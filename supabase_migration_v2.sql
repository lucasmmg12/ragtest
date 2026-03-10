-- ============================================
-- RAG System V2 - Maximum Precision Upgrade
-- Run this in Supabase SQL Editor
-- ⚠️ This DROPS existing documents and re-creates with new schema
-- ============================================

-- 1. Drop existing objects
DROP TRIGGER IF EXISTS update_conversation_on_message ON messages;
DROP TRIGGER IF EXISTS documents_fts_update ON documents;
DROP FUNCTION IF EXISTS match_documents;
DROP FUNCTION IF EXISTS hybrid_search;
DROP FUNCTION IF EXISTS update_conversation_timestamp;
DROP FUNCTION IF EXISTS documents_fts_trigger;
DROP INDEX IF EXISTS documents_embedding_idx;
DROP INDEX IF EXISTS documents_metadata_idx;
DROP INDEX IF EXISTS documents_fts_idx;
DROP TABLE IF EXISTS messages;
DROP TABLE IF EXISTS conversations;
DROP TABLE IF EXISTS documents;

-- 2. Enable extensions
CREATE EXTENSION IF NOT EXISTS vector;

-- 3. Create documents table with FTS support and 3072-dim vectors
CREATE TABLE documents (
  id BIGSERIAL PRIMARY KEY,
  content TEXT NOT NULL,
  metadata JSONB DEFAULT '{}'::jsonb,
  embedding VECTOR(1536),
  fts TSVECTOR,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 4. Create conversations table
CREATE TABLE conversations (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  title TEXT DEFAULT 'Nueva conversación',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 5. Create messages table
CREATE TABLE messages (
  id BIGSERIAL PRIMARY KEY,
  conversation_id UUID REFERENCES conversations(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('user', 'assistant')),
  content TEXT NOT NULL,
  sources JSONB DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 6. Create HNSW index for fast vector similarity search (3072 dims)
CREATE INDEX documents_embedding_idx 
ON documents 
USING hnsw (embedding vector_cosine_ops)
WITH (m = 16, ef_construction = 64);

-- 7. Create GIN index for full-text search
CREATE INDEX documents_fts_idx 
ON documents 
USING gin (fts);

-- 8. Create GIN index on metadata for filtering
CREATE INDEX documents_metadata_idx 
ON documents 
USING gin (metadata);

-- 9. Create index on conversation messages
CREATE INDEX messages_conversation_idx 
ON messages (conversation_id, created_at);

-- 10. Auto-generate tsvector on insert/update
CREATE OR REPLACE FUNCTION documents_fts_trigger() 
RETURNS TRIGGER AS $$
BEGIN
  NEW.fts := to_tsvector('spanish', COALESCE(NEW.content, ''));
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER documents_fts_update
BEFORE INSERT OR UPDATE ON documents
FOR EACH ROW
EXECUTE FUNCTION documents_fts_trigger();

-- 11. Hybrid search function: Vector + Full-Text with Reciprocal Rank Fusion
CREATE OR REPLACE FUNCTION hybrid_search(
  query_text TEXT,
  query_embedding VECTOR(1536),
  match_count INT DEFAULT 15,
  full_text_weight FLOAT DEFAULT 1.0,
  semantic_weight FLOAT DEFAULT 1.0,
  rrf_k INT DEFAULT 60
)
RETURNS TABLE (
  id BIGINT,
  content TEXT,
  metadata JSONB,
  similarity FLOAT,
  rank_score FLOAT
)
LANGUAGE sql
AS $$
WITH semantic_search AS (
  SELECT
    d.id,
    d.content,
    d.metadata,
    1 - (d.embedding <=> query_embedding) AS similarity,
    ROW_NUMBER() OVER (ORDER BY d.embedding <=> query_embedding) AS rank_ix
  FROM documents d
  ORDER BY d.embedding <=> query_embedding
  LIMIT match_count * 2
),
keyword_search AS (
  SELECT
    d.id,
    d.content,
    d.metadata,
    ts_rank_cd(d.fts, websearch_to_tsquery('spanish', query_text)) AS fts_rank,
    ROW_NUMBER() OVER (ORDER BY ts_rank_cd(d.fts, websearch_to_tsquery('spanish', query_text)) DESC) AS rank_ix
  FROM documents d
  WHERE d.fts @@ websearch_to_tsquery('spanish', query_text)
  ORDER BY fts_rank DESC
  LIMIT match_count * 2
)
SELECT
  COALESCE(ss.id, ks.id) AS id,
  COALESCE(ss.content, ks.content) AS content,
  COALESCE(ss.metadata, ks.metadata) AS metadata,
  COALESCE(ss.similarity, 0.0)::FLOAT AS similarity,
  (
    COALESCE(semantic_weight / (rrf_k + ss.rank_ix), 0.0) +
    COALESCE(full_text_weight / (rrf_k + ks.rank_ix), 0.0)
  )::FLOAT AS rank_score
FROM semantic_search ss
FULL OUTER JOIN keyword_search ks ON ss.id = ks.id
ORDER BY rank_score DESC
LIMIT match_count;
$$;

-- 12. Keep simple vector-only search as fallback
CREATE OR REPLACE FUNCTION match_documents(
  query_embedding VECTOR(1536),
  match_threshold FLOAT DEFAULT 0.3,
  match_count INT DEFAULT 10
)
RETURNS TABLE (
  id BIGINT,
  content TEXT,
  metadata JSONB,
  similarity FLOAT
)
LANGUAGE plpgsql
AS $$
BEGIN
  RETURN QUERY
  SELECT
    d.id,
    d.content,
    d.metadata,
    1 - (d.embedding <=> query_embedding) AS similarity
  FROM documents d
  WHERE 1 - (d.embedding <=> query_embedding) > match_threshold
  ORDER BY d.embedding <=> query_embedding
  LIMIT match_count;
END;
$$;

-- 13. Create function to update conversation timestamp
CREATE OR REPLACE FUNCTION update_conversation_timestamp()
RETURNS TRIGGER AS $$
BEGIN
  UPDATE conversations SET updated_at = NOW() WHERE id = NEW.conversation_id;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 14. Create trigger for auto-updating conversation timestamp
CREATE TRIGGER update_conversation_on_message
AFTER INSERT ON messages
FOR EACH ROW
EXECUTE FUNCTION update_conversation_timestamp();

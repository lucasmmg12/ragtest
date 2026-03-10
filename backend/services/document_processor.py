"""
Document processor - Extracts text from various file formats.
Supports: PDF, DOCX, XLSX/XLS, CSV, TXT, MD
"""
import csv
import io
import re
from pathlib import Path

from PyPDF2 import PdfReader
from openpyxl import load_workbook
from docx import Document


def extract_text_from_pdf(file_path: str) -> str:
    """Extract text from a PDF file."""
    reader = PdfReader(file_path)
    pages = []
    for i, page in enumerate(reader.pages):
        text = page.extract_text()
        if text and text.strip():
            pages.append(f"[Página {i + 1}]\n{text.strip()}")
    return "\n\n".join(pages)


def extract_text_from_docx(file_path: str) -> str:
    """Extract text from a Word document."""
    doc = Document(file_path)
    paragraphs = []
    for para in doc.paragraphs:
        if para.text.strip():
            paragraphs.append(para.text.strip())
    # Also extract from tables
    for table in doc.tables:
        for row in table.rows:
            row_text = " | ".join(cell.text.strip() for cell in row.cells if cell.text.strip())
            if row_text:
                paragraphs.append(row_text)
    return "\n\n".join(paragraphs)


def extract_text_from_excel(file_path: str) -> str:
    """Extract text from an Excel file."""
    wb = load_workbook(file_path, read_only=True, data_only=True)
    sheets = []
    for sheet_name in wb.sheetnames:
        ws = wb[sheet_name]
        rows = []
        for row in ws.iter_rows(values_only=True):
            row_values = [str(cell) if cell is not None else "" for cell in row]
            row_text = " | ".join(v for v in row_values if v)
            if row_text:
                rows.append(row_text)
        if rows:
            sheets.append(f"[Hoja: {sheet_name}]\n" + "\n".join(rows))
    wb.close()
    return "\n\n".join(sheets)


def extract_text_from_csv(file_path: str) -> str:
    """Extract text from a CSV file."""
    rows = []
    with open(file_path, "r", encoding="utf-8", errors="replace") as f:
        reader = csv.reader(f)
        for row in reader:
            row_text = " | ".join(cell.strip() for cell in row if cell.strip())
            if row_text:
                rows.append(row_text)
    return "\n".join(rows)


def extract_text_from_text(file_path: str) -> str:
    """Extract text from a plain text or markdown file."""
    with open(file_path, "r", encoding="utf-8", errors="replace") as f:
        return f.read()


# Map of file extensions to extraction functions
EXTRACTORS = {
    ".pdf": extract_text_from_pdf,
    ".docx": extract_text_from_docx,
    ".xlsx": extract_text_from_excel,
    ".xls": extract_text_from_excel,
    ".csv": extract_text_from_csv,
    ".txt": extract_text_from_text,
    ".md": extract_text_from_text,
    ".json": extract_text_from_text,
    ".xml": extract_text_from_text,
    ".html": extract_text_from_text,
    ".htm": extract_text_from_text,
}

SUPPORTED_EXTENSIONS = list(EXTRACTORS.keys())


def clean_text(text: str) -> str:
    """
    Remove invalid Unicode characters that break JSON serialization.
    Handles surrogate pairs, null bytes, and control characters.
    """
    # Remove surrogate characters (U+D800 to U+DFFF)
    text = text.encode('utf-8', errors='ignore').decode('utf-8', errors='ignore')
    # Remove null bytes
    text = text.replace('\x00', '')
    # Remove other problematic control characters (keep newlines and tabs)
    text = re.sub(r'[\x01-\x08\x0b\x0c\x0e-\x1f\x7f]', '', text)
    return text


def process_document(file_path: str) -> dict:
    """
    Process a document file and extract its text content.
    Returns a dict with 'content' and 'metadata'.
    """
    path = Path(file_path)
    ext = path.suffix.lower()

    if ext not in EXTRACTORS:
        raise ValueError(
            f"Formato no soportado: {ext}. "
            f"Formatos soportados: {', '.join(SUPPORTED_EXTENSIONS)}"
        )

    extractor = EXTRACTORS[ext]
    content = extractor(file_path)

    # Clean invalid Unicode characters (surrogates, null bytes, etc.)
    content = clean_text(content)

    if not content or not content.strip():
        raise ValueError(f"No se pudo extraer texto del archivo: {path.name}")

    return {
        "content": content,
        "metadata": {
            "filename": path.name,
            "file_type": ext,
            "file_size": path.stat().st_size,
        },
    }

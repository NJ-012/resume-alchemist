from docx import Document
import io

def extract_from_docx(docx_bytes: bytes) -> str:
    doc = Document(io.BytesIO(docx_bytes))
    return "\\n".join([paragraph.text for paragraph in doc.paragraphs])

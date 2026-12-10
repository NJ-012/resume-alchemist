from docx import Document
from docx.opc.exceptions import PackageNotFoundError
import io
import zipfile

def extract_from_docx(docx_bytes: bytes) -> str:
    if not docx_bytes.startswith(b"PK"):
        raise ValueError("File is not a valid DOCX")
    try:
        doc = Document(io.BytesIO(docx_bytes))
    except (PackageNotFoundError, zipfile.BadZipFile) as exc:
        raise ValueError("DOCX could not be parsed") from exc
    return "\n".join(paragraph.text for paragraph in doc.paragraphs)

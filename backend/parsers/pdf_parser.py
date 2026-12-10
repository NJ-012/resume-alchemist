import fitz  # PyMuPDF

def extract_from_pdf(pdf_bytes: bytes) -> dict:
    if not pdf_bytes.startswith(b"%PDF-"):
        raise ValueError("File is not a valid PDF")
    try:
        with fitz.open(stream=pdf_bytes, filetype="pdf") as doc:
            text = "\n".join(page.get_text() for page in doc)
    except fitz.FileDataError as exc:
        raise ValueError("PDF could not be parsed") from exc
    return {"raw_text": text, "structured": {}}

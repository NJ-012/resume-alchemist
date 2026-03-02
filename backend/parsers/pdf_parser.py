import fitz  # PyMuPDF

def extract_from_pdf(pdf_bytes: bytes) -> dict:
    doc = fitz.open(stream=pdf_bytes, filetype="pdf")
    text = ""
    for page in doc:
        text += page.get_text()
    
    # Structure text logic placeholder
    return {"raw_text": text, "structured": {}}

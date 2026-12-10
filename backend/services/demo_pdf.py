import io

from reportlab.lib.pagesizes import letter
from reportlab.lib.styles import ParagraphStyle
from reportlab.platypus import Preformatted, SimpleDocTemplate


def render_demo_pdf(resume_text: str) -> bytes:
    output = io.BytesIO()
    document = SimpleDocTemplate(
        output,
        pagesize=letter,
        rightMargin=54,
        leftMargin=54,
        topMargin=54,
        bottomMargin=54,
    )
    style = ParagraphStyle(
        "SyntheticResume",
        fontName="Courier",
        fontSize=9,
        leading=12,
    )
    document.build([Preformatted(resume_text, style, maxLineLength=96)])
    return output.getvalue()

import html


def render_resume_pdf(resume_text: str, format_name: str) -> bytes:
    import weasyprint

    escaped_text = html.escape(resume_text)
    accent = "#C9A84C" if format_name == "human" else "#111111"
    font = "Arial, sans-serif" if format_name == "ats" else "'DM Sans', sans-serif"
    document = f"""<!doctype html>
<html><head><meta charset="utf-8"><style>
body {{ color: {accent}; font-family: {font}; font-size: 10pt; margin: 36px; }}
pre {{ white-space: pre-wrap; overflow-wrap: anywhere; font: inherit; }}
</style></head><body><pre>{escaped_text}</pre></body></html>"""
    return weasyprint.HTML(string=document).write_pdf()

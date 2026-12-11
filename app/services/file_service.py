from pypdf import PdfReader
import pdfplumber
import docx
import io
import logging

logger = logging.getLogger(__name__)

class FileService:
    @staticmethod
    def extract_text(file_content: bytes, filename: str) -> str:
        """
        Extracts text from PDF or DOCX files.
        """
        logger.info(f"Extracting text from file: {filename}, size: {len(file_content)} bytes")
        
        if filename.lower().endswith('.pdf'):
            return FileService._extract_from_pdf(file_content)
        elif filename.lower().endswith('.docx'):
            return FileService._extract_from_docx(file_content)
        elif filename.lower().endswith('.tex'):
            # LaTeX files - extract as plain text
            return FileService._extract_from_latex(file_content)
        else:
            # Assume plain text
            return file_content.decode('utf-8', errors='ignore')

    @staticmethod
    def _extract_from_pdf(content: bytes) -> str:
        """Extract text from PDF using pdfplumber (primary) with pypdf fallback."""
        text = ""
        
        # Try pdfplumber first (better for complex PDFs)
        try:
            with pdfplumber.open(io.BytesIO(content)) as pdf:
                for page in pdf.pages:
                    page_text = page.extract_text()
                    if page_text:
                        text += page_text + "\n"
            
            if text.strip():
                logger.info(f"Successfully extracted {len(text)} characters using pdfplumber")
                return text.strip()
        except Exception as e:
            logger.warning(f"pdfplumber failed: {e}, trying pypdf...")
        
        # Fallback to pypdf
        try:
            pdf_reader = PdfReader(io.BytesIO(content))
            text = ""
            for page in pdf_reader.pages:
                page_text = page.extract_text()
                if page_text:
                    text += page_text + "\n"
            
            if text.strip():
                logger.info(f"Successfully extracted {len(text)} characters using pypdf")
                return text.strip()
        except Exception as e:
            logger.error(f"pypdf also failed: {e}")
        
        raise ValueError("Could not extract text from PDF. Please try a different file format.")

    @staticmethod
    def _extract_from_docx(content: bytes) -> str:
        """Extract text from DOCX files."""
        try:
            doc = docx.Document(io.BytesIO(content))
            lines = [para.text for para in doc.paragraphs if para.text.strip()]
            # Many CV templates put content in tables.
            for table in doc.tables:
                for row in table.rows:
                    cells = [c.text.strip() for c in row.cells if c.text.strip()]
                    if cells:
                        lines.append(" | ".join(dict.fromkeys(cells)))
            text = "\n".join(lines)
            logger.info(f"Successfully extracted {len(text)} characters from DOCX")
            return text
        except Exception as e:
            logger.error(f"DOCX extraction failed: {e}")
            raise ValueError(f"Could not extract text from DOCX: {e}")

    @staticmethod
    def _extract_from_latex(content: bytes) -> str:
        """Extract readable text from LaTeX files by removing common commands."""
        import re
        
        text = content.decode('utf-8', errors='ignore')
        
        # Remove common LaTeX commands but keep the content
        # Remove document class and packages
        text = re.sub(r'\\documentclass\[.*?\]\{.*?\}', '', text)
        text = re.sub(r'\\usepackage\[.*?\]\{.*?\}', '', text)
        text = re.sub(r'\\usepackage\{.*?\}', '', text)
        
        # Remove begin/end environments but keep content
        text = re.sub(r'\\begin\{.*?\}', '', text)
        text = re.sub(r'\\end\{.*?\}', '', text)
        
        # Extract text from common commands
        text = re.sub(r'\\textbf\{(.*?)\}', r'\1', text)
        text = re.sub(r'\\textit\{(.*?)\}', r'\1', text)
        text = re.sub(r'\\emph\{(.*?)\}', r'\1', text)
        text = re.sub(r'\\section\*?\{(.*?)\}', r'\n\n\1\n', text)
        text = re.sub(r'\\subsection\*?\{(.*?)\}', r'\n\1\n', text)
        text = re.sub(r'\\href\{.*?\}\{(.*?)\}', r'\1', text)
        
        # Remove other commands
        text = re.sub(r'\\[a-zA-Z]+\*?(\[.*?\])?(\{.*?\})?', '', text)
        
        # Clean up
        text = re.sub(r'[{}\\]', '', text)
        text = re.sub(r'\n{3,}', '\n\n', text)
        text = re.sub(r'[ \t]+', ' ', text)
        
        logger.info(f"Successfully extracted {len(text)} characters from LaTeX")
        return text.strip()

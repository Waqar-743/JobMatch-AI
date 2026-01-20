# Job Search Crew 🚀

A high-fidelity Job Recruitment Swarm powered by **CrewAI**, **FastAPI**, and **React**.

## Project Structure
- `app/`: Modern FastAPI backend
  - `main.py`: Entry point for the API and WebSockets
  - `models.py`: SQLAlchemy database models
  - `services/`: Specialized services (CV Parsing, Crew Integration)
- `frontend/`: React 19 + TypeScript + Tailwind UI
- `main.py`: Core CrewAI Agent and Task logic
- `jobs.db`: Local SQLite database for persistent tracking

## Features
- **Multi-Agent Search**: Researcher, Strategist, and Writer agents cooperate to find and analyze jobs.
- **Resume Matching**: Advanced semantic analysis of CV vs Job Description.
- **CV Extraction**: Support for PDF and DOCX resume parsing.
- **WebSocket Logs**: Real-time feedback from the agent swarm.
- **Modern Dashboard**: High-fidelity UI with synergy gauges and cover letter previews.

## Setup Instructions

1. **Backend**:
   ```bash
   pip install -r requirements.txt
   # Set your API keys in .env
   python -m app.main
   ```

2. **Frontend**:
   ```bash
   cd frontend
   npm install
   npm run build
   ```

## Workflow
1. **Upload**: Drag and drop your CV in the Search Hub.
2. **Search**: Enter your target role and initialize the swarm.
3. **Execute**: Watch agents work in real-time via WebSockets.
4. **Dashboard**: Review personalized matches and generated cover letters.

### 3. Install Dependencies (if not already done)
```powershell
pip install -r requirements.txt
```

### 4. Run the Script
```powershell
python main.py
```

## System Workflow
1. **Job Researcher**: Searches for recent job postings based on a user query using SerperDevTool.
2. **Resume Strategist**: Compares search results with the provided resume to find the best match.
3. **Cover Letter Writer**: Drafts a professional, personalized cover letter for the top job posting.

## Troubleshooting
- **API Key Errors**: Ensure your keys are correctly pasted in `.env` without quotes or spaces.
- **Connection Issues**: Check your internet connection. Groq and Serper APIs require an active connection.
- **Timeout Errors**: The script has a build-in timeout of 120 seconds. For very complex searches, you may need to increase this in `main.py`.

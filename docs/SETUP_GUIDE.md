# Setup Guide (Windows PowerShell)

## Prerequisites
- Python 3.11+ (tested on Python 3.14)
- Node.js 18+ and npm
- Optional: PostgreSQL 15+, Tesseract OCR, AWS S3 bucket

## 1. Clone & Environment Configuration
```powershell
Copy-Item .env.example .env
```
For quick local development without PostgreSQL installed, set `USE_POSTGRES=False` in `.env` (uses local `backend/db.sqlite3`). For PostgreSQL, keep `USE_POSTGRES=True`, create the database `digital_memory_vault`, and install `psycopg[binary]`.

## 2. Backend Setup
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
# Optional heavy AI packages (Sentence Transformers):
# .\.venv\Scripts\python.exe -m pip install -r requirements-ai.txt

.\.venv\Scripts\python.exe manage.py migrate
.\.venv\Scripts\python.exe manage.py seed_demo
.\.venv\Scripts\python.exe manage.py runserver 8000
```

## 3. Frontend Setup
```powershell
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173`.

## 4. Running Tests & Production Build
```powershell
# Backend tests
cd backend
.\.venv\Scripts\python.exe manage.py test -v 2

# Frontend type-check & Vite build
cd frontend
npm run build
```

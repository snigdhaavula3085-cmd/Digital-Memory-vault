# Digital Memory Vault – AI-Powered Personal Memory Management and Remembrance System

Digital Memory Vault is a full-stack web application built with **React.js + Tailwind CSS** and **Python + Django REST Framework** designed to securely store, organize, analyze, and revisit personal memories.

## Key Features Implemented

- **Authentication & RBAC (`accounts/`)**:
  - Registration, Login, JWT access/refresh + token blacklisting logout
  - Password recovery token flow (`/api/auth/password-reset/` and `/api/auth/password-reset/confirm/`)
  - Role-Based Access Control (`USER`, `ADMIN`) and strict per-user ownership isolation
- **Multimedia Vault & Encryption (`memories/`)**:
  - Photographs, videos, voice recordings (including in-browser microphone recording), personal notes, diary entries, and documents (PDF/text/images)
  - File validation (extension + size quota) & optional AWS S3 cloud storage (`USE_S3=True`) with local `media/` fallback
  - Fernet symmetric encryption at rest for sensitive diary entries & personal notes
  - Personalized collections, tags, favorites, archiving, and soft-delete Trash + Restore
- **Memory Rewind – On This Day**:
  - Automatically groups memories from the same month/day in previous years (`"1 Year Ago"`, `"3 Years Ago"`, `"5 Years Ago"`, etc.)
  - Auto-generates flashback notifications (e.g., *"You visited Goa 1 year ago today"*)
- **Interactive Memory Timeline & Calendar**:
  - Monthly calendar with per-day memory counts and chronological timeline by original capture date
- **Smart Reminder System & Notifications**:
  - Recurring reminders (`yearly`, `monthly`, `weekly`, `none`) for birthdays, anniversaries, reunions, and occasions with advance notification days
- **AI Engine (`memories/ai_engine.py`)**:
  - Natural-language **Semantic Search** (`/api/memories/search/?q=...`) with optional `sentence-transformers` and built-in semantic vector + synonym expansion fallback
  - Automatic image captioning & EXIF capture-date extraction
  - Document OCR/text extraction (`pypdf` for PDFs, text files, optional `pytesseract` for images)
  - Extractive NLP summarization & mood detection for diary entries and notes
- **Dashboard, Secure Sharing & Backup**:
  - Interactive monthly activity chart, storage quota meter, counts by media type, and favorite collections
  - Permission-controlled share links (`view` / `download`, optional passcode, expiry, revocation)
  - Full JSON vault export & restore (`/api/backup/export/`, `/api/backup/restore/`)

## Quick Start (Local Development)

### 1. Backend (Django REST Framework)
```powershell
cd backend
.\.venv\Scripts\python.exe manage.py migrate
.\.venv\Scripts\python.exe manage.py seed_demo   # Optional: creates demo@memoryvault.ai / VaultDemo@123
.\.venv\Scripts\python.exe manage.py runserver 8000
```

### 2. Frontend (React + Vite + Tailwind CSS)
```powershell
cd frontend
npm run dev
```
Open `http://localhost:5173` in your browser.

### 3. Run Backend Tests
```powershell
cd backend
.\.venv\Scripts\python.exe manage.py test memories -v 2
```

## Optional Production Configuration (`.env`)
Copy `.env.example` to `.env` to enable:
- **PostgreSQL**: set `USE_POSTGRES=True` and `POSTGRES_*` variables (install `psycopg[binary]`)
- **AWS S3**: set `USE_S3=True` and `AWS_*` variables
- **Sentence Transformers**: set `USE_SENTENCE_TRANSFORMERS=True` (install `sentence-transformers`)

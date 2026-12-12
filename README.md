# Digital Memory Vault – AI-Powered Personal Memory Management & Remembrance System

Digital Memory Vault is a full-stack web application built with **React, TypeScript, Tailwind CSS, Recharts, Axios** and **Python, Django, Django REST Framework, JWT, PostgreSQL** to securely store, organize, analyze, and revisit personal memories.

## Key Features
- **Authentication, Profile & Two-Factor Security**:
  - Registration with Full Name, duplicate-email prevention, password strength indicator, and separate show/hide password toggles
  - Login with show/hide password, Remember Me (`localStorage` vs `sessionStorage`), Forgot Password token reset, and optional TOTP **Two-Factor Authentication (2FA)**
  - Profile management with avatar picture upload, phone/location/bio editing, and persisted Light/Dark theme preference
- **Multimedia & Encrypted Storage**: Store photographs, videos, audio recordings (including in-browser voice recording), PDFs/documents, personal notes, and Fernet-encrypted diary entries, with file downloads and confirmation dialogs.
- **Memory Rewind – On This Day**: Automatically extracts EXIF capture dates/times from uploaded photos and surfaces `"1 Year Ago"`, `"3 Years Ago"`, and `"5 Years Ago"` flashbacks (including leap-year handling).
- **AI-Powered Intelligence**:
  - Natural-language **Semantic Search** (Sentence Transformers + built-in TF-IDF semantic fallback)
  - Automatic **Image Descriptions** (OpenAI/Gemini Vision or Pillow EXIF scene analyzer)
  - **OCR Text Extraction** (`pytesseract` + `pypdf` for PDFs and scanned documents)
  - **AI Summarization & Smart Categorization** with mood detection and tag suggestions
- **Search, Filter, Timeline & Calendar**: Global search, date-range, category, and tag filters, chronological Month/Year grouped timeline, and Monthly/Yearly calendar views.
- **Smart Reminders & Notifications**: Recurring reminders (`daily`, `weekly`, `monthly`, `yearly`, `none`) across Birthdays, Anniversaries, Family Occasions, Friends' Special Days, College Events, and Milestones, with advance alerts, postpone actions, in-app notifications, browser notifications, and optional SMTP emails.
- **Collections, Favorites & Secure Sharing**: Custom albums, favorites gallery, soft-delete trash/restore, permission-controlled share links (passcode + expiry + view/download), and JSON backup/restore.
- **Analytics Dashboard & Themes**: Interactive Recharts visualizations, dashboard Quick Upload & Recent Notifications widgets, and persisted **Light and Dark modes**.

## Technologies Used
- **Frontend**: React 18, TypeScript, Vite, Tailwind CSS, React Router, Axios, Recharts, Lucide React
- **Backend**: Python, Django, Django REST Framework, SimpleJWT, Cryptography (Fernet), Pillow, pypdf
- **Database & Storage**: PostgreSQL (SQLite fallback for quick local dev), AWS S3 (`django-storages` + `boto3`, local `media/` fallback)
- **AI & OCR**: Sentence Transformers, OpenAI/Gemini Vision & Text APIs (optional), Tesseract OCR, built-in NLP/TF-IDF fallbacks

## Project Structure
```text
digital-memory-vault/
├── backend/
│   ├── accounts/          # Custom User, JWT auth, RBAC, password recovery
│   ├── ai_services/       # Semantic search, summarization, OCR, vision, categorization
│   ├── analytics/         # Real-time dashboard & analytics aggregations
│   ├── collections/       # User albums & categories
│   ├── config/            # Django settings, URLs, WSGI/ASGI
│   ├── memories/          # Memories, EXIF, Fernet encryption, On This Day, sharing, backup
│   ├── notifications/     # In-app & email notification generator
│   └── reminders/         # Recurring reminders, calendar expansion, postpone
├── frontend/
│   └── src/
│       ├── components/    # Reusable UI cards, charts, share modal, spinners
│       ├── context/       # AuthContext, ThemeContext (Light/Dark), ToastContext
│       ├── hooks/         # useAuth, useTheme, useToast, useBrowserNotifications, useDebounce
│       ├── layouts/       # AuthLayout, DashboardLayout
│       ├── pages/         # All 16+ full-stack pages
│       ├── services/      # Axios API clients & JWT refresh interceptor
│       └── types/         # TypeScript domain interfaces
├── docs/                  # API.md, ARCHITECTURE.md, SETUP_GUIDE.md
├── .env.example
├── .gitignore
├── DEVELOPMENT_STATUS.md
├── docker-compose.yml
├── LICENSE
└── README.md
```

## Windows PowerShell Quick Start
1. **Backend**:
```powershell
Copy-Item .env.example .env
# Edit .env (set USE_POSTGRES=False for quick local SQLite, or configure PostgreSQL credentials)
cd backend
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe manage.py migrate
.\.venv\Scripts\python.exe manage.py seed_demo
.\.venv\Scripts\python.exe manage.py runserver 8000
```
2. **Frontend**:
```powershell
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173` (Demo account: `demo@memoryvault.ai` / `VaultDemo@123`).

## Documentation & Screenshots
- [API Documentation](docs/API.md)
- [System Architecture](docs/ARCHITECTURE.md)
- [Detailed Setup Guide](docs/SETUP_GUIDE.md)
- [Development Status](DEVELOPMENT_STATUS.md)

_Screenshots: Add screenshots of Landing Page, Dashboard, On This Day Rewind, AI Search, and Analytics to `docs/screenshots/`._

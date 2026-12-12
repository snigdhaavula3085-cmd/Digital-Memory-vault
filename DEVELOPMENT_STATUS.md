# Development Status

## Completed Modules
- **Authentication, Profile & RBAC (`backend/accounts`)**: Registration (`full_name`, duplicate email validation), JWT login/refresh/logout, TOTP Two-Factor Authentication (`2fa/setup`, `2fa/verify-setup`, `2fa/login`, `2fa/disable`), password reset token flow, avatar picture upload, persisted `theme_preference`, user privacy preferences, `USER`/`ADMIN` role enforcement.
- **Memories & Multimedia Vault (`backend/memories`)**: Photos, videos, audio (upload + browser microphone capture), PDFs/documents, encrypted diaries & notes (Fernet), EXIF date/time extraction, date-range/category/tag filters, favorites, archiving, trash/restore, file download, confirmation dialogs, JSON backup export & restore.
- **On This Day, Timeline & Calendar**: Automatic `1 Year Ago` / `3 Years Ago` / `5 Years Ago` flashbacks with leap-year handling (`Feb 29` on `Feb 28`), hide-from-rewind toggle, Month/Year grouped visual timeline, and Monthly/Yearly memory & reminder calendar.
- **Smart Reminders & Notifications**: Daily/weekly/monthly/yearly/one-time recurrence across 9 occasion categories, date & time, advance notification days, complete & postpone actions, in-app notifications, browser Notification API integration, and optional SMTP email hook.
- **AI Services (`backend/ai_services`)**: Natural-language semantic search, extractive NLP summarization & mood detection, image descriptions, PDF/image OCR extraction, and smart categorization.
- **Frontend (React + TypeScript + Tailwind + Recharts + Axios)**: All 16 pages + Password Reset + Shared Memory public viewer, persisted Light & Dark modes, Dashboard Quick Upload & Recent Notifications widgets, pagination, confirmation dialogs, and toast notifications.

## Environment-Dependent / Optional Integrations
- **PostgreSQL**: Configured in `backend/config/settings.py` via `USE_POSTGRES=True`. Local verification ran against SQLite (`USE_POSTGRES=False`) because PostgreSQL server is not installed on the local host; enable `USE_POSTGRES=True` and install `psycopg[binary]` when pointing to a PostgreSQL server.
- **Sentence Transformers / External Vision & LLM APIs / Tesseract OCR**: Integrated with graceful pure-Python fallbacks (`hashed-tfidf-256`, Pillow scene analyzer, extractive NLP summarizer, `pypdf` PDF text extraction). Install `backend/requirements-ai.txt`, Tesseract binary, or set `AI_VISION_API_KEY` / `AI_TEXT_API_KEY` in `.env` to activate external/heavyweight models.
- **AWS S3**: Integrated via `django-storages` + `boto3` when `USE_S3=True` and AWS credentials are set in `.env`.
- **Email Delivery**: Uses Django console email backend by default; configure `EMAIL_HOST`, `EMAIL_HOST_USER`, and `EMAIL_HOST_PASSWORD` in `.env` for live SMTP delivery.

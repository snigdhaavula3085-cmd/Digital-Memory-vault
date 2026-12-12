# System Architecture – Digital Memory Vault

## Overview
Digital Memory Vault follows a decoupled **client-server REST architecture**:
- **Frontend**: React 18 + TypeScript + Vite + Tailwind CSS (light/dark mode), Axios HTTP client with JWT refresh interceptor, Recharts visualizations, and React Router v6.
- **Backend**: Django + Django REST Framework organized into modular domain apps:
  - `accounts` — Custom `User` model (`USER`/`ADMIN`), JWT auth, password recovery, RBAC permissions.
  - `memories` — Core `Memory`, `Tag`, `ShareLink` models, EXIF extraction (`exif.py`), Fernet encryption (`encryption.py`), file validation (`storage.py`), On This Day & Timeline views, JSON backup/restore.
  - `collections` — User-scoped themed albums (`Collection`).
  - `reminders` — Recurring reminders (`daily`, `weekly`, `monthly`, `yearly`, `none`), calendar expansion, postpone workflow.
  - `notifications` — Deduplicated in-app alerts + optional SMTP email delivery.
  - `ai_services` — Semantic search (`SentenceTransformer` + TF-IDF cosine fallback), image captioning (OpenAI/Gemini or Pillow scene analyzer), OCR (`pytesseract` + `pypdf`), summarization, and smart categorization.
  - `analytics` — Live SQL aggregations for dashboard KPIs and Recharts graphs.

## Security & Privacy Design
1. **Per-User Isolation**: Every queryset filters by `request.user` and uses object-level `IsOwner` / `IsOwnerOrAdmin` permissions so one user can never read or modify another user's private memories.
2. **Encryption at Rest**: Diary entries and personal notes can be encrypted via `cryptography.fernet.Fernet` before database persistence and decrypted only for authenticated owners (or valid share tokens).
3. **JWT + Token Blacklist**: Short-lived access tokens (60m) + rotating refresh tokens (7d) blacklisted on logout.
4. **Controlled Sharing**: `ShareLink` records generate unguessable URL tokens with `view` vs `download` permissions, optional expiry timestamps, optional hashed passcodes, and instant revocation.

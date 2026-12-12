# Digital Memory Vault – REST API Reference

Base URL: `http://127.0.0.1:8000/api`

All endpoints except `/health/`, `/auth/register/`, `/auth/login/`, `/auth/refresh/`, `/auth/password-reset/`, `/auth/password-reset/confirm/`, and `/memories/shared/<token>/` require `Authorization: Bearer <access_token>`.

---

## Health
- `GET /health/` — Returns API status, active database engine (`postgresql` or `sqlite3`), and storage backend (`s3` or `local`).

## Authentication & RBAC (`/api/auth/`)
| Method | Endpoint | Description |
|---|---|---|
| POST | `/auth/register/` | Create account (`full_name` or `username`, unique `email`), auto-provision 5 default collections, return JWT pair |
| POST | `/auth/login/` | Obtain JWT access + refresh tokens and user profile (or `requires_2fa` challenge if 2FA enabled) |
| POST | `/auth/2fa/login/` | Complete 2FA login with `challenge_token` and 6-digit `otp_code` |
| POST | `/auth/2fa/setup/` | Generate TOTP secret and `otpauth://` provisioning URI |
| POST | `/auth/2fa/verify-setup/` | Verify 6-digit code and enable 2FA |
| POST | `/auth/2fa/disable/` | Disable 2FA after password check |
| POST | `/auth/refresh/` | Refresh JWT access token (with rotation) |
| POST | `/auth/logout/` | Blacklist refresh token |
| GET, PATCH | `/auth/profile/` | Retrieve or update profile details, avatar image (`multipart/form-data`), `theme_preference`, and privacy/notification settings |
| POST | `/auth/change-password/` | Change password with current password check |
| POST | `/auth/password-reset/` | Request password reset token |
| POST | `/auth/password-reset/confirm/` | Confirm reset token and set new password |
| GET | `/auth/admin/users/` | List users (`ADMIN` role only) |
| PATCH | `/auth/admin/users/<id>/` | Update user role or active status (`ADMIN` role only) |

## Memories (`/api/memories/`)
| Method | Endpoint | Description |
|---|---|---|
| GET | `/memories/` | Paginated list (`q`, `type`, `collection`, `tag`, `category`, `favorite`, `archived`, `deleted`, `date_from`, `date_to`, `ordering`, `page`) |
| POST | `/memories/` | Create memory (multipart upload or JSON note/diary; extracts EXIF & runs AI enrichment) |
| GET, PATCH, DELETE | `/memories/<id>/` | View, update, or soft-delete (`?permanent=true` to permanently delete) |
| POST | `/memories/<id>/restore/` | Restore soft-deleted memory from trash |
| POST | `/memories/<id>/toggle-favorite/` | Toggle favorite status |
| POST | `/memories/<id>/toggle-archive/` | Toggle archive status |
| POST | `/memories/<id>/toggle-rewind-hide/` | Hide/unhide memory from On This Day flashbacks |
| POST | `/memories/<id>/ai-summarize/` | Generate/refresh AI summary for memory |
| POST | `/memories/<id>/ai-describe/` | Generate/refresh AI image description |
| GET, POST | `/memories/<id>/share/` | List or create permission-controlled share links (`view`/`download`, optional passcode & expiry) |
| DELETE | `/memories/share-links/<id>/` | Revoke a share link |
| GET | `/memories/shared/<token>/` | Public share viewer (`?passcode=...` when protected) |
| GET | `/memories/on-this-day/` | Flashbacks grouped by `1 Year Ago`, `3 Years Ago`, etc. (`?date=YYYY-MM-DD`, leap-year aware) |
| GET | `/memories/timeline/` | Chronological feed and monthly calendar memory counts (`?year=&month=&date=`) |
| GET | `/memories/tags/` | List user tags |
| GET | `/memories/backup/export/` | Export collections, memories, and reminders as JSON |
| POST | `/memories/backup/restore/` | Restore exported JSON backup |

## Collections (`/api/collections/`)
- `GET, POST /collections/` — List or create user collections
- `GET, PATCH, DELETE /collections/<id>/` — Retrieve, edit, or delete collection
- `POST /collections/<id>/add-memory/` — Assign a memory to a collection (`{"memory_id": <id>}`)

## Reminders & Notifications (`/api/reminders/`, `/api/notifications/`)
- `GET, POST /reminders/` — List or create reminders (`daily`, `weekly`, `monthly`, `yearly`, `none`)
- `GET, PATCH, DELETE /reminders/<id>/` — View, edit, or delete reminder
- `POST /reminders/<id>/toggle-complete/` — Toggle completed state
- `POST /reminders/<id>/postpone/` — Postpone reminder (`{"days": 3}` or `{"new_date": "YYYY-MM-DD"}`)
- `GET /reminders/calendar/?year=YYYY&month=M` — Expand recurring occurrences across a month
- `GET /notifications/` — List notifications (auto-generates On This Day & upcoming reminder alerts)
- `POST /notifications/<id>/read/` — Mark single notification read
- `POST /notifications/mark-all-read/` — Mark all notifications read

## AI Services (`/api/ai/`)
- `GET /ai/status/` — Active AI engines (Sentence Transformers / TF-IDF fallback, Vision, Summarizer, Tesseract OCR)
- `GET /ai/search/?q=<natural language query>` — Semantic search ranked with relevance scores & match reasons
- `POST /ai/summarize/` — Summarize memory (`memory_id`) or raw `text`
- `POST /ai/describe-image/` — Generate image description
- `POST /ai/extract-ocr/` — Extract text from PDF or image
- `POST /ai/categorize/` — Suggest category and tags for memory or draft text

## Analytics (`/api/analytics/`)
- `GET /analytics/dashboard/` & `GET /analytics/overview/` — Live database KPIs, monthly uploads/captures, yearly activity, category pie breakdown, storage by type, and mood distribution.

# Notes app: Django + DRF + PostgreSQL + React (JWT auth)

```
notes-app/
├── docker-compose.yml        # PostgreSQL only
├── backend/                  # Django + DRF API
│   ├── requirements.txt
│   ├── .env.example
│   ├── config/               # settings, urls
│   ├── accounts/             # register, login, refresh, logout, me
│   └── notes/                # Note model, CRUD API, tests
└── frontend/                 # React (Vite)
    └── src/ (api.js, auth.jsx, pages/)
```

## Run it

**1. Database**
```bash
docker compose up -d
```
(No Docker? Create a Postgres database and user yourself and put them in `backend/.env`.)

**2. Backend**
```bash
cd backend
python -m venv venv
source venv/bin/activate          # Windows: venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env              # edit SECRET_KEY
python manage.py migrate
python manage.py createsuperuser  # optional, for /admin/
python manage.py runserver        # http://localhost:8000
```

**3. Frontend** (new terminal)
```bash
cd frontend
npm install
npm run dev                       # http://localhost:5173
```

Open http://localhost:5173, create an account, and start writing.

**Tests:** `cd backend && python manage.py test`

## API

| Method | Endpoint | Auth | Purpose |
|---|---|---|---|
| POST | `/api/auth/register/` | no | `{username, email, password}` |
| POST | `/api/auth/login/` | no | returns `{access, refresh}` |
| POST | `/api/auth/refresh/` | no | `{refresh}` returns a new `{access, refresh}` |
| POST | `/api/auth/logout/` | yes | `{refresh}` blacklists the refresh token |
| GET | `/api/auth/me/` | yes | current user |
| GET | `/api/notes/` | yes | list; `?search=`, `?ordering=`, `?page=` |
| POST | `/api/notes/` | yes | `{title, content, is_pinned}` |
| GET/PUT/PATCH/DELETE | `/api/notes/<id>/` | yes | your own notes only (others return 404) |

Send the access token as `Authorization: Bearer <access>`.

## How the JWT flow works

- Access token lives 15 minutes; refresh token lives 7 days (`SIMPLE_JWT` in `settings.py`).
- Refresh tokens **rotate**: each refresh returns a new one and blacklists the old one.
- Logout blacklists the current refresh token server-side.
- `frontend/src/api.js` attaches the access token to each request. On a 401 it refreshes once, retries the request, and signs the user out if the refresh fails.

## Before you deploy

- Tokens are kept in `localStorage` for simplicity. That is readable by any script on the page (XSS). For production, consider an httpOnly refresh-token cookie.
- Set `DEBUG=False`, a strong `SECRET_KEY`, real `ALLOWED_HOSTS` and `CORS_ALLOWED_ORIGINS`, and serve through gunicorn + HTTPS.
- Run `python manage.py flushexpiredtokens` periodically (cron) to clear old blacklist rows.

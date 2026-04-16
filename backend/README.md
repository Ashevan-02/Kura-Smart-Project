# KuraSmart Backend

AI-powered child nutrition monitoring API.

## Setup

```bash
cp .env.example .env        # fill in your values
npm install
psql -d kurasmart -f database/schema.sql
npm run dev
```

## Generate RSA Keys

```bash
openssl genrsa -out private.pem 2048
openssl rsa -in private.pem -pubout -out public.pem
```

Paste the contents (with `\n` for newlines) into `.env` as `JWT_PRIVATE_KEY` and `JWT_PUBLIC_KEY`.

## API Base URL

```
http://localhost:3000/api/v1
```

## Key Endpoints

| Method | Path | Auth |
|--------|------|------|
| POST | /auth/register | No |
| POST | /auth/verify-otp | No |
| POST | /auth/login | No |
| GET | /children | Yes |
| POST | /children/:id/measurements | Yes |
| POST | /children/:id/pantry | Yes |
| GET | /notifications | Yes |
| GET | /health | No |

## Architecture

- **Parent isolation**: every query is scoped to `parent_id = req.parentId`
- **Z-scores**: WHO LMS method, capped at ±3 SD
- **Growth faltering**: flagged when any z-score drops > 0.5 SD
- **AI privacy**: only `age_months`, `nutritional_status`, `ingredient_names` sent to AI
- **Offline sync**: client UUIDs accepted; duplicate inserts are idempotent

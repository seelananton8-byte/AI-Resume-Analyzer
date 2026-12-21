# ResumeAI – AI Resume Analyzer

A full-stack MERN application where users upload a resume (PDF or DOCX) and receive an AI-generated review: an overall score, ATS compatibility, skills match, strengths, weaknesses, missing keywords and prioritised suggestions. Progress is streamed live over WebSockets and results stay in sync across open tabs.

| | |
|---|---|
| **Live app** | https://ai-resume-analyzer-pied-delta.vercel.app |
| **API health check** | https://ai-resume-analyzer-backend-c06w.onrender.com/api/health |
| **Source code** | https://github.com/seelananton8-byte/AI-Resume-Analyzer |

> The backend runs on Render's free tier, which sleeps after about 15 minutes without traffic. The first request after a break can take up to a minute. Later requests are fast.

## Features

- Register and log in with email and password, or continue with Google
- Forgot password: a single-use reset link is sent by email (valid for 1 hour)
- Upload a resume (PDF or DOCX, up to 5 MB) with drag and drop
- AI review with:
  - overall score plus ATS compatibility, skills match and content quality scores
  - strengths and weaknesses
  - missing keywords for the role the resume targets
  - prioritised, actionable suggestions (high, medium, low)
- **Live progress** while the analysis runs ("Reading text", "Analyzing with Groq", "Saving")
- **Live sync**: an analysis created or deleted in one tab appears in the other tabs without refreshing
- Dashboard with totals, average and best score, latest analysis and recent history
- History page with search and delete
- Profile page with your real account details and score summary; you can change your name
- Settings: theme, change password (signs out your other devices) and delete account (removes all of your data)
- Automatic fallback between AI providers when one is busy or out of quota
- Responsive layouts (tested from 320 px wide phones to desktop) with light and dark themes

## Requirement coverage

| Requirement | How it is met | Main files |
|---|---|---|
| Full-stack MERN integration | React single-page app talks to an Express REST API; data is stored in MongoDB through Mongoose models | `src/`, `backend/` |
| Complex authentication | bcrypt password hashing, short-lived JWT access token kept in memory, rotating refresh token in an httpOnly cookie (stored only as a hash, reuse detection revokes all sessions), Google sign-in with server-side ID token verification, password reset through a hashed single-use emailed token, rate limits (per IP and per email), generic login errors | `backend/controllers/authController.js`, `backend/controllers/passwordController.js`, `backend/utils/generateToken.js`, `backend/middleware/authMiddleware.js`, `src/services/api.js`, `src/context/AuthContext.jsx` |
| Real-time sync | Socket.IO with JWT handshake and one private room per user: live analysis progress and cross-tab sync | `backend/socket.js`, `backend/utils/progress.js`, `src/services/socket.js` |
| Third-party APIs | Groq and Google Gemini LLM APIs with automatic fallback, Google Identity Services (sign-in), Brevo transactional email API, MongoDB Atlas | `backend/services/ai/`, `backend/controllers/authController.js`, `backend/utils/mailer.js` |
| File upload and LLM analysis | Multer upload, real file-type check, text extraction with `pdf-parse` and `mammoth`, structured JSON analysis from the LLM | `backend/middleware/uploadMiddleware.js`, `backend/utils/extractText.js`, `backend/services/ai/` |

The AI layer is provider-agnostic. Adding another provider (for example OpenAI) means writing one request function in `backend/services/ai/providers.js` and adding it to the `PROVIDERS` map.

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | React 19, Vite, React Router 7, Axios, Socket.IO client, lucide-react, plain CSS |
| Backend | Node.js, Express 5, Mongoose, Socket.IO, bcryptjs, jsonwebtoken, google-auth-library, Multer, pdf-parse, mammoth, helmet, express-rate-limit, cookie-parser |
| Database | MongoDB Atlas (free M0 cluster) |
| AI | Groq API, Google Gemini API |
| Sign-in and email | Google Identity Services, Brevo email API |
| Hosting | Vercel (frontend), Render (backend), MongoDB Atlas |
| Quality | oxlint, Vite production build |

## Architecture

```mermaid
flowchart LR
  B[Browser<br/>React SPA] -->|"/api/* rewrite"| V[Vercel]
  V -->|proxy| R[Render<br/>Express API + Socket.IO]
  B -->|WebSocket| R
  R --> M[(MongoDB Atlas)]
  R -->|first choice| G[Groq API]
  R -.->|fallback| GM[Gemini API]
  B -->|ID token| GO[Google Sign-In]
  R -->|verify token| GO
  R -->|reset emails| BR[Brevo]
```

- **REST:** the browser calls `/api/...` on the Vercel domain. `vercel.json` rewrites these requests to the Render backend. Because the browser only talks to one site, the refresh-token cookie stays first-party (`SameSite=Lax`) and also works in Safari.
- **WebSocket:** Vercel cannot proxy WebSockets, so Socket.IO connects directly to Render and authenticates with the access token.

### What happens during an analysis

1. The browser uploads the file with an `X-Job-Id` header.
2. The server checks the real file type from its first bytes, extracts the text and stores the text only. The original file is never saved.
3. The browser asks for the analysis. The server redacts email, phone and links from the text, then sends it to Groq. If Groq fails (quota, bad key, timeout or invalid JSON), it switches to Gemini.
4. The reply is validated and clamped (scores 0–100, list lengths, allowed priorities), then saved.
5. Progress events are emitted to the user's private socket room throughout, and a `analysis:created` event updates the user's other tabs.

## Security

- Passwords hashed with bcrypt (cost 12); wrong email and wrong password return the same message
- Access token lives in memory only (never in `localStorage`); refresh token is an httpOnly cookie scoped to `/api/auth`, `Secure` in production
- Refresh tokens are stored as SHA-256 hashes, rotated on every use, and expire automatically through a MongoDB TTL index. Reusing an old token revokes all of that user's sessions
- Google sign-in: the ID token is verified on the server (signature, expiry, issuer and our client id) and the Google email must be verified. An existing password account is never linked automatically, because our own sign-up does not verify email ownership
- Password reset: random 256-bit token, only its SHA-256 hash is stored, valid for 1 hour, usable once (single atomic update), identical response for every address, limited to 5 requests per hour per email, and every session of the account is signed out after a reset
- Client-side refresh calls are de-duplicated into one request, so rotation never causes false theft alerts
- Every resume and analysis query is filtered by the logged-in user, so one user can never read another user's data
- Socket connections require a valid token; users are placed in their own room and cannot join others
- Uploads: 5 MB limit, one file, `.pdf` or `.docx` only, content checked by file signature, kept in memory
- AI safety: resume text is wrapped as data with instructions to ignore any commands inside it; contact details are removed before leaving the server; model output is validated; React escapes all rendered text
- helmet security headers, CORS allow-list, request rate limits (300 requests/minute per IP; 100 login or register attempts per 15 minutes per IP) and 10 analyses per hour per user to protect the free AI quota
- Deleting the last analysis of a resume also deletes the stored resume text. Resumes that never got an analysis are removed automatically after 24 hours
- One password rule on the server for sign-up, reset and change (8 to 72 bytes, an uppercase letter and a number)
- Changing or resetting a password signs out every device immediately: refresh tokens are deleted and access tokens issued before the change are rejected
- Change password and delete account need the current password (accounts that only use Google must confirm with a fresh Google sign-in), and are limited to 10 attempts per 15 minutes per user
- Deleting an account removes its analyses, resumes, sessions and the user record

## API reference

All routes except `register`, `login`, `google`, `forgot-password`, `reset-password`, `refresh`, `logout` and `health` need `Authorization: Bearer <accessToken>`.

| Method and path | Description |
|---|---|
| `POST /api/auth/register` | Create an account, start a session |
| `POST /api/auth/login` | Log in, start a session |
| `POST /api/auth/google` | Sign in or sign up with a Google ID token |
| `POST /api/auth/forgot-password` | Email a password reset link (same answer for any address) |
| `POST /api/auth/reset-password` | Set a new password with the emailed token |
| `POST /api/auth/refresh` | Rotate the refresh cookie, return a new access token |
| `POST /api/auth/logout` | End the current session |
| `GET /api/auth/me` | Current user |
| `POST /api/auth/change-password` | Change the password, sign out other devices |
| `PATCH /api/users/me` | Update my name |
| `POST /api/users/me/delete` | Delete my account and all of its data |
| `POST /api/resumes` | Upload a resume (multipart field `resume`) |
| `POST /api/resumes/:id/analyze` | Run the AI analysis |
| `GET /api/analyses` | List my analyses, newest first |
| `GET /api/analyses/:id` | One analysis |
| `DELETE /api/analyses/:id` | Delete an analysis |
| `GET /api/health` | Health check |

Socket events sent to the user: `analysis:progress`, `analysis:created`, `analysis:deleted`.

## Project structure

```
ai-resume-analyzer/
├── src/                       React app
│   ├── components/            DashboardLayout, ProtectedRoute, GuestRoute, GoogleSignInButton, Navbar
│   ├── context/               AuthContext, ToastContext
│   ├── hooks/                 useAuth, useToast
│   ├── pages/                 Home, Login, Register, Dashboard, AnalyzeResume, Results, History, ...
│   ├── services/              api (Axios + auto refresh), socket, resumeService, analysisService
│   ├── styles/                CSS per page
│   └── utils/                 date and score helpers
├── backend/
│   ├── config/db.js           MongoDB connection
│   ├── controllers/           auth (+ Google), password reset, account, resume, analysis
│   ├── middleware/            auth check, upload handling, rate limit for password actions
│   ├── models/                User, RefreshToken, Resume, Analysis
│   ├── routes/
│   ├── services/ai/           prompt, providers (Groq, Gemini), fallback analyzer
│   ├── utils/                 tokens, password rule, Google token check, text extraction, progress events, mailer (Brevo), cleanup job
│   ├── socket.js              Socket.IO server
│   └── server.js
└── vercel.json                /api proxy and SPA fallback
```

## Run locally

**Requirements:** Node.js 20 or newer, a free MongoDB Atlas cluster, and at least one free AI key (Groq from console.groq.com or Gemini from aistudio.google.com).

```bash
git clone https://github.com/seelananton8-byte/AI-Resume-Analyzer.git
cd AI-Resume-Analyzer
```

**Backend**

```bash
cd backend
npm install
```

Copy `.env.example` to `.env` and fill in the values (see the table below). Generate each JWT secret with:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Use two different values for the access and refresh secrets. Then:

```bash
npm run dev
```

**Frontend** (new terminal, project root)

```bash
npm install
```

Copy `.env.example` to `.env.local`, then:

```bash
npm run dev
```

Open http://localhost:5173.

### Environment variables

**Backend (`backend/.env`)**

| Name | Purpose |
|---|---|
| `MONGO_URI` | MongoDB connection string (include a database name) |
| `CLIENT_URL` | Frontend origin allowed by CORS and Socket.IO; several can be comma-separated |
| `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET` | Token signing secrets (must differ) |
| `JWT_ACCESS_EXPIRES`, `JWT_REFRESH_EXPIRES` | Token lifetimes (`15m`, `7d`) |
| `AI_PROVIDERS` | Provider order, for example `groq,gemini`. Providers without a key are skipped |
| `GROQ_API_KEY`, `GROQ_MODEL` | Groq key and model |
| `GOOGLE_CLIENT_ID` | Google OAuth client id. Leave empty to disable Google sign-in |
| `BREVO_API_KEY`, `MAIL_FROM_EMAIL`, `MAIL_FROM_NAME` | Brevo key and a verified sender for reset emails. When empty in development, the reset link is printed in the server console |
| `GEMINI_API_KEY`, `GEMINI_MODEL` | Gemini key and model |
| `NODE_ENV` | `production` turns on `Secure` cookies |
| `TRUST_PROXY_HOPS` | Number of proxies in front of the app (`2` on Render behind Vercel) |
| `COOKIE_SAMESITE` | Optional, defaults to `lax` |

Model names change over time. If a provider returns "model not found", pick a current model from that provider's model list and update the variable.

**Frontend (`.env.local`)**

| Name | Purpose |
|---|---|
| `VITE_API_URL` | `http://localhost:5000/api` locally, `/api` on Vercel |
| `VITE_SOCKET_URL` | `http://localhost:5000` locally, the Render URL on Vercel |
| `VITE_GOOGLE_CLIENT_ID` | Same Google client id as the backend. Leave empty to hide the Google button |

## Deployment

- **Render (backend):** root directory `backend`, build command `npm install`, start command `npm start`, health check path `/api/health`, plus the backend environment variables above.
- **Vercel (frontend):** import the repository, set `VITE_API_URL=/api` and `VITE_SOCKET_URL=<Render URL>`. `vercel.json` rewrites `/api/*` to Render and sends every other path to `index.html` so page refreshes work.
- **MongoDB Atlas:** allow network access from Render, and use a separate database user and database name for production.

## Known limitations

- Scanned or image-only resumes are not supported (there is no OCR); the app asks for a text-based PDF or DOCX.
- Sign-up does not verify email ownership. For that reason a Google sign-in is refused when the same email already has a password account.
- Free AI tiers have rate and daily limits. When all providers are busy the app shows a "try again in a minute" message. Review each provider's data-use terms for free tiers before sending sensitive documents.
- Provider cool-downs and rate limits are kept in server memory, and Socket.IO runs on a single instance. Running several instances would need a shared store (for example Redis).
- Automated tests cover the backend only (run `npm test` inside `backend/`). There are no UI tests yet.

## Future improvements

- Optional profile details such as a target job role that the AI can use
- Email verification at sign-up
- OCR for scanned resumes
- Match a resume against a pasted job description
- UI tests
- OpenAI as an additional provider

## Author

Developed by Anton Sureshkumar S.

# Cadence — Live Voice Mock-Interview Coach

Cadence uses a clean, decoupled **three-tier architecture** (**Presentation → Application → Data**) so your data never depends on local server files or ephemeral container disks:

1. **Presentation Layer (React 19 + Vite static SPA)**: Auth gate, BYOK Gemini API key screen, live voice studio, JD/resume upload UI, feedback reports, and client-side PDF/Markdown export.
2. **Application Layer (Stateless Node/Express + WebSocket API)**: Verifies Email/Password (`scrypt`) and Google Sign-In ID tokens, signs stateless JWT sessions (`HttpOnly` cookies or cross-origin Bearer fallback), parses uploaded PDF/DOCX files strictly in memory (5 MB cap), and proxies Gemini voice/evaluation calls using each user's own API key.
3. **Data Layer (MongoDB Atlas M0 free tier)**: Managed cloud document database that stays warm continuously with no 5-minute cold starts and stores users, studio preferences, interview sessions/reports, custom questions, and tailored prep decks.

## Bring-Your-Own-Key (BYOK) for Gemini

No server-side `GEMINI_API_KEY` is required or used. After signing in, each visitor pastes their own Gemini API key (stored strictly in their own browser—**never** saved in MongoDB or logged on the server).

## Quick Setup (Environment Variables)

Copy `.env.example` to `.env` and fill in:

1. **`MONGODB_URI`**: Free M0 cluster connection string from [MongoDB Atlas](https://www.mongodb.com/atlas) (no credit card required, 512 MB storage, stays warm—only pauses after 30 days of zero connections).
2. **`AUTH_JWT_SECRET`**: Random signing string (`node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`).
3. **`GOOGLE_CLIENT_ID`** *(optional)*: Web OAuth 2.0 Client ID from Google Cloud Console to enable **Continue with Google**.
4. **`ALLOWED_ORIGINS`** *(for split hosting)*: Comma-separated URLs of your frontend (e.g. `https://cadence.vercel.app`).
5. **`VITE_API_BASE_URL`** *(for split hosting)*: Public URL of your API server (leave blank for single-host deployments).

## Running Locally

Requires **Node.js 20+** (22 LTS recommended).

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

## Deploying (Vercel / Netlify / GitHub Pages + API Host)

- **Important note on WebSockets**: GitHub Pages hosts static files only, and Vercel/Netlify serverless functions cannot hold long-lived bidirectional WebSocket connections (`/live`) open for live voice interviews.
- **Recommended split setup**:
  1. Deploy the **static frontend** (`npm run build` → `dist/`) to **Vercel**, **Netlify**, or **GitHub Pages** with `VITE_API_BASE_URL=https://your-api-host`.
  2. Deploy the **stateless API container** (`Dockerfile`) to **Render**, **Railway**, or **Google Cloud Run** (WebSocket-capable) with `MONGODB_URI`, `AUTH_JWT_SECRET`, `GOOGLE_CLIENT_ID`, and `ALLOWED_ORIGINS` set.
- **Single-host setup** (simplest): Deploy the `Dockerfile` directly to Render, Railway, or Cloud Run and leave `VITE_API_BASE_URL` blank. No persistent disk or volume is required.

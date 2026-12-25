# Cadence — Live Voice Mock-Interview Coach

Cadence is a standalone full-stack mock-interview coach built with **React**, **Express**, **WebSockets**, and the **Gemini API** (`gemini-4-live` for real-time voice conversation and `gemini-helium` for structured clarity and pacing evaluations).

## Bring-Your-Own-Key (BYOK) Architecture

No server-side `GEMINI_API_KEY` is required or used. When anyone opens the app:

1. They are prompted to paste their own Gemini API key (available from [Google AI Studio](https://aistudio.google.com/apikey)).
2. Cadence verifies the key and keeps it strictly inside that visitor's own browser (`sessionStorage` by default, or `localStorage` if they opt to remember it).
3. The Node.js server proxies requests using only the key supplied by that visitor (`x-gemini-api-key` header for REST endpoints and inside the first WebSocket `start` message for `/live`—never in URL query strings, never logged, never stored on disk).
4. Interview history, custom questions, and tailored JD/resume prep decks are stored privately in each visitor's own browser `localStorage`.
5. Uploaded job descriptions and resumes (`.pdf`, `.docx`, max 5 MB) are parsed **strictly in memory** during the single request and discarded immediately—no disk storage, file bucket, or database is required.

Because the server does **not** fall back to `process.env.GEMINI_API_KEY`, sharing your deployed URL never consumes your personal API quota.

## Running Locally (Outside Google AI Studio)

Requires **Node.js 20+** (22 LTS recommended).

```bash
npm install
npm run dev
```

Open `http://localhost:3000` and paste your Gemini API key when prompted.

## Building & Deploying to Production

```bash
npm run build
NODE_ENV=production npm start
```

Because live voice uses a persistent WebSocket endpoint (`/live`), deploy to a Node.js host that supports **WebSockets** and **HTTPS** (HTTPS is required by browsers for microphone access):

- **Google Cloud Run** (supports WebSockets, set request timeout to `600s` or higher)
- **Render** (Web Service — Node environment)
- **Railway**
- **Fly.io**

Using the included `Dockerfile`:

```bash
docker build -t cadence .
docker run -p 3000:3000 cadence
```

No secret environment variables are needed on the host (`PORT` is automatically picked up from the platform).

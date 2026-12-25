# Cadence Performance & Coaching Roadmap

This roadmap makes Cadence noticeably faster and more reliable in production first—fixing painfully slow API key verification, sluggish audio capture, bloated initial page loads, uncompressed responses, and heavy database queries—before shipping quick UX wins, a multi-metric Progress Dashboard, and Multi-Question Mock Interview Loops.

## User Review & Critical Decisions

> [!IMPORTANT]
> The plan reflects every choice you confirmed in the interview and orders the work so performance fixes and quick UX wins ship first before adding new coaching flows.

- **Confirmed Decision 1 (Primary Focus)**: **Performance first** — optimize live voice latency, initial page load speed, server response compression, and MongoDB query efficiency before layering in new features.
- **Confirmed Decision 2 (New Capabilities)**: Add both a **Progress Dashboard with trend charts** and **Multi-Question Full Mock Interview Loops** (built on the existing live voice and evaluation pipeline).
- **Confirmed Decision 3 (Practice & Onboarding Mode)**: **Keep strictly live voice with a BYOK Gemini API key** — no text-only practice mode or fake demo sandbox will be added.
- **Confirmed Decision 4 (Delivery Pacing)**: **Quick UX wins and performance fixes first**, structured into clear, independently shippable phases so every release improves real-world speed immediately.
- **Open Choice (Default Proposed)**: For **Full Mock Interview Loops**, default to **per-question evaluation as you finish each round** (run in the background while you transition to the next question) rather than evaluating all 3–5 transcripts in one giant call at the end. This avoids timeouts, preserves partial progress if a connection drops, and makes the final Loop Summary appear almost instantly.

---

## 1. Overview & Core Concept

- **What It Does**: Evolves Cadence from a single-question live voice practice studio into a fast, resilient interview readiness platform with three layered upgrades:
  1. **Phase 1 — Performance & Quick UX Wins**: Instant API key verification (~150–300ms instead of multi-second LLM inference), lower mic-to-voice latency, faster cold page loads, compressed API/asset delivery, leaner MongoDB sync, safe delete confirmation, and clearer live connection/evaluation feedback.
  2. **Phase 2 — Progress Dashboard & Trend Charts**: Upgrade the existing History view into an interactive analytics workspace showing overall score trajectory, clarity/structure/pacing/depth dimension trends, speaking pace (WPM) relative to the optimal 130–160 WPM band, filler rate trends, per-track averages, and fast filtering.
  3. **Phase 3 — Multi-Question Full Mock Interview Loops**: Allow candidates to launch a realistic 2–5 question sequential interview loop (drawn from any track or a Tailored Prep set) with seamless round transitions, live round tracking, background per-round grading, and a unified Loop Summary report with PDF export.
- **Target Audience / Persona**: Job seekers, students, and engineers preparing for high-stakes behavioral, technical, system design, and case interviews who rely on snappy real-time voice coaching across repeated practice sessions.
- **Key Value**: Every second shaved off voice turnaround, page load, and report generation keeps candidates immersed in realistic interview flow, while trend charts and full loops turn isolated drills into measurable interview readiness.

---

## 2. User Experience & Visual Design

### Key User Flows

1. **Instant API Key Verification & Studio Load (Performance)**:
   - Pasting a Gemini API key and clicking **Verify** validates the key via a lightweight metadata check with a strict timeout—taking a fraction of a second instead of waiting for a full model reply or spinning indefinitely.
   - Returning signed-in visitors see the Studio immediately while heavy secondary views (Progress Dashboard, Tailored Prep, Question Bank, Rubric, PDF generator) load silently in the background on demand.
   - Server responses arrive compressed, and hashed frontend assets cache immutably in the browser.
2. **Low-Latency Live Voice Session**:
   - Microphone capture runs off the main UI thread (AudioWorklet with automatic fallback), reducing voice chunk delay and stopping UI stutter while transcripts stream in real time.
   - Clear inline state cues communicate connecting, listening, speaking, reconnecting, and evaluating states without fake telemetry clutter.
   - Keyboard shortcuts (`M` to mute/unmute, `Esc` to close modals) keep focus on speaking.
3. **Progress Dashboard & Trend Charts**:
   - Opens from the existing History / Progress view with a clean single-row filter bar (Track selector, Time range: Last 10 / 30 days / All, and live Search).
   - Displays a crisp 4-column summary strip (`Sessions`, `Avg Score`, `Avg Pace`, `Fillers/min`) with tabular numerals, followed by interactive charts:
     - **Score & Dimension Trajectory**: Toggleable trend line plotting Overall Score alongside Clarity, Structure, Pacing, and Depth.
     - **Cadence & Filler Trends**: Speaking pace plotted against a shaded 130–160 WPM optimal zone, paired with fillers per minute dropping over time.
     - **Track Breakdown**: Compact comparison rows showing session count, average score, and pace per interview track.
   - Below the charts sits the dense session history table with inline delete confirmation (preventing accidental loss), quick PDF export, and one-click report viewing.
   - Empty state explains what will appear after the first evaluated session with a single primary button (`Start Your First Session`); loading state shows geometry-matched skeleton rows.
4. **Full Mock Interview Loop**:
   - Inside the Practice studio setup, a compact segmented toggle lets the candidate choose **Single Question** or **Full Loop (2–5 questions)** from either a selected Track or a saved Tailored Prep set.
   - During a loop, a quiet inline indicator tracks progress (`Round 2 of 4 · System Design`) and lets the candidate click **Next Round** once ready.
   - Finishing a round triggers background grading for that question while the next question loads cleanly—no dead wait between rounds.
   - Completing the final round opens a unified **Loop Summary** showing aggregate readiness, per-round score comparison, cross-round strengths/gaps, one-click navigation into each individual round report, and a combined PDF download.

### Visual Identity & Theme

- **Aesthetic Direction**: Calm, precision acoustic studio — preserving Cadence's existing crisp light workspace without visual drift.
- **Color Palette & Mood**: Existing neutral canvas (`#F7F8FA` background, `#FFFFFF` flat structural surfaces, `#E2E8F0` hairline borders, `#0F172A` primary ink, `#64748B` muted metadata) with focused `#1D4ED8` blue reserved strictly for primary actions, active chart series, and active segmented controls. Semantic colors appear solely for data meaning (`#16A34A` optimal/strong, `#D97706` caution/slightly fast, `#DC2626` alert/needs focus), always paired with text labels.
- **Typography & Hierarchy**: Existing `Plus Jakarta Sans` (display headings), `DM Sans` (body prose and controls), and `IBM Plex Mono` with `tabular-nums` strictly on scores, dates, WPM, filler counts, and round counters.
- **Component Styling & Layout**: Single-elevation flat cards with subtle 1px hairline borders (zero nested bordered boxes, zero static pill badges, zero thick left accent bars). All metadata uses quiet unboxed text with `·` separators. All buttons, tabs, and filters stay single-line (`whitespace-nowrap shrink-0`). Responsive layout preserves the full 1440px desktop canvas while keeping mobile headers compact (≤ 15% sticky height).
- **Interactive Feedback & Motion**: Micro-interactions settle within 200ms using `transform` and `opacity` only, respecting `prefers-reduced-motion`. Hovering chart data points shows crisp floating tooltips with exact session date, question title, and metric values.

---

## 3. Key Product Decisions & Trade-Offs

- **Decision 1: Lightweight Metadata Check for API Key Verification**
  - *Chosen Approach*: Replace the full LLM text generation call (`ai.interactions.create` on `gemini-helium`, which waits for model inference and burns quota) with a lightweight, zero-token Gemini metadata/models check using the user's key header, paired with strict server-side (~6s) and client-side (~10s) abort timeouts and clear error messaging.
  - *Why*: Cuts verification time from several seconds (often 5–15s on busy or free-tier keys) down to ~150–300ms, never burns generation quota during sign-in, and guarantees the Verify button can never hang forever.
  - *Alternatives Considered*: Keeping a prompt-based `"Reply with OK."` generation call is unnecessarily slow and fragile; skipping verification altogether would let users enter broken keys and fail later mid-interview.

- **Decision 2: AudioWorklet Off-Main-Thread Capture with Graceful Fallback**
  - *Chosen Approach*: Replace the deprecated main-thread `ScriptProcessorNode` (4096-sample chunks ≈ 256 ms) with an `AudioWorkletNode` streaming smaller 1024–2048 sample PCM16 frames, falling back cleanly to `ScriptProcessorNode` only in environments without AudioWorklet support.
  - *Why*: Eliminates UI thread blocking during live transcripts and visualizers, cuts microphone capture delay in half, and smooths barge-in responsiveness.
  - *Alternatives Considered*: Keeping `ScriptProcessorNode` with a smaller buffer risks audio crackle and dropped frames whenever React re-renders.

- **Decision 3: Lazy-Loaded Secondary Views & On-Demand PDF Export**
  - *Chosen Approach*: Code-split non-primary workspace views and dynamically import the PDF generator only when the user clicks Export PDF; pair with HTTP gzip/deflate compression and long-term immutable caching for content-hashed assets on the Express server.
  - *Why*: Cuts initial JavaScript download size substantially—critical on Render's free-tier single container and mobile networks—with zero change to how the app works.
  - *Alternatives Considered*: Leaving everything in one monolithic bundle slows first load even for users who only want to launch a voice session immediately.

- **Decision 4: Slim Bootstrap Payload + Single-Query MongoDB Writes**
  - *Chosen Approach*: Return lightweight session summaries (scores, metrics, question metadata, track, role, date) during initial workspace bootstrap and fetch full transcripts/rewritten answers on demand when opening a report. Consolidate record writes to minimize sequential database round-trips and guard cold-start index initialization against concurrent race conditions.
  - *Why*: Keeps startup fast even after a user accumulates dozens of saved interviews, and cuts Atlas M0 bandwidth and latency.
  - *Alternatives Considered*: Eagerly transferring every transcript on every login grows linearly with history and slows mobile reloads.

- **Decision 5: Pure Inline SVG Charts vs. Heavy Charting Libraries**
  - *Chosen Approach*: Build the Progress Dashboard trend charts using lightweight, accessible, responsive SVG primitives (matching the existing sparkline visual grammar) with crisp interactive hover states and keyboard-focusable points—no heavy third-party charting bundle.
  - *Why*: Aligns directly with the **performance-first** goal (near-zero bundle cost) and gives total typographic control for `IBM Plex Mono` tabular labels and the shaded WPM target band.
  - *Alternatives Considered*: Adding a large charting library would add hundreds of KB and slow down the exact initial performance we're optimizing.

- **Decision 6: Background Per-Round Evaluation for Mock Loops**
  - *Chosen Approach*: Save and evaluate each completed round in the background via the existing evaluation endpoint while the candidate proceeds to the next question, then aggregate round summaries into a persistent Loop record.
  - *Why*: Prevents long end-of-loop wait times, eliminates API timeout risk on 45-minute loops, and ensures no completed round is ever lost if Wi-Fi drops mid-loop.
  - *Alternatives Considered*: One giant combined evaluation call at the end is slower, brittle, and harder to recover from on failure.

---

## 4. Technical Architecture & Data Strategy *(Technical Reference)*

### Architecture & Component Diagram

```text
┌─────────────────────────────────────────────────────────────────────────┐
│                          Browser Client (React)                         │
│                                                                         │
│  ┌──────────────┐   ┌────────────────────────────────────────────────┐  │
│  │  Auth & BYOK │──▶│  App Shell (Practice Studio loaded eagerly)    │  │
│  │  Gates       │   │  Lazy Views: Progress · Tailored · Bank · PDF  │  │
│  └──────────────┘   └──────┬──────────────────────┬──────────────────┘  │
│                            │                      │                     │
│                ┌───────────▼──────────┐  ┌────────▼──────────────────┐  │
│                │ AudioWorklet Capture │  │ Loop Orchestrator &       │  │
│                │ (16kHz PCM + RMS)    │  │ Progress Chart Engine     │  │
│                └───────────┬──────────┘  └────────┬──────────────────┘  │
└────────────────────────────┼──────────────────────┼─────────────────────┘
                             │ wss:// (live audio)  │ https:// (gzip JSON)
                             ▼                      ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                  Express + WebSocket Server (Render)                    │
│                                                                         │
│  • Compression middleware + immutable /assets/* cache headers           │
│  • Fast Key Check (zero-token metadata ping + 6s abort timeout)         │
│  • Live Voice Relay (gemini-4-live) with timeout & clean reconnect cue  │
│  • Evaluation Route (gemini-helium) with abort timeout & retry safety   │
│  • Auth & Session Middleware (HMAC JWT / HttpOnly Cookie / Google GIS)  │
│  • Data API: slim bootstrap, on-demand session detail, loop CRUD        │
└────────────────────────────────────┬────────────────────────────────────┘
                                     │ pooled connection (atomic ops)
                                     ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                       MongoDB Atlas M0 (Cluster)                        │
│                                                                         │
│  users · user_preferences · interview_sessions (summary-projected)      │
│  custom_questions · tailored_preps · interview_loops (Phase 3)          │
└─────────────────────────────────────────────────────────────────────────┘
```

### Data Model & State

- **Session Summary (Slim Bootstrap)**: Contains `id`, `createdAt`, `track`, `level`, `role`, `voiceName`, `question` title/metadata, `metrics` (`wpm`, `fillerCount`, `fillerRatePerMin`, `durationSeconds`), `report` aggregate scores (`overallScore`, `readinessLabel`, `dimensionScores`), and optional `loopId` / `roundIndex`.
- **Session Detail (On-Demand)**: Full `transcript`, `frameworkBreakdown`, `pacingAnalysis`, `strengths`, `improvements`, and `rewrittenAnswer` loaded when a user opens a report or triggers PDF export.
- **Interview Loop (Phase 3)**: Groups 2–5 sequential rounds (`id`, `userId`, `createdAt`, `title`, `sourceType`, `track`, `level`, `role`, `roundCount`, `completedRounds`, `roundSessionIds`, `aggregateScore`, `aggregateReadiness`).
- **Backwards Compatibility**: Existing single-question sessions remain valid with zero migration downtime; summary projection works seamlessly across old and new records.

### Interactive Component & State Mapping

- **Studio Live Session**:
  - `Start Session` → initializes AudioWorklet (or fallback), opens `wss://` relay, updates connection state (`connecting` → `listening`/`speaking`), handles clean error/timeout recovery with an immediate Retry button.
  - `M` shortcut / Mute button → silences mic transmission cleanly while preserving the socket.
  - `End & Evaluate` → triggers `/api/evaluate` with timeout guard; displays phased status (`Analyzing transcript…`, `Scoring structure…`); saves to MongoDB and opens the report.
- **Progress Dashboard**:
  - Filter controls (`Track`, `Timeframe`, `Search`) mutate memoized view state synchronously on the client with zero extra network calls.
  - Metric toggle (`Overall` / `Clarity` / `Structure` / `Pacing` / `Depth`) updates the primary SVG trend line smoothly; hovering/focusing any point updates the exact tooltip.
  - `Delete` button toggles an inline `Confirm / Cancel` state instead of deleting immediately.
  - `Export PDF` dynamically loads the PDF generator and fetches full session detail if not yet cached in memory.
- **Mock Interview Loop Runner**:
  - Mode selector (`Single` / `Loop`) reveals loop length (2–5) and source (`Track Mix` / `Tailored Prep Set`).
  - `Finish Round` saves round transcript, dispatches background evaluation, advances `roundIndex`, and displays round status pills/text (`Graded` / `Grading…`) before launching the next live question.
  - `View Loop Summary` renders cross-round metrics once all rounds are done and supports combined PDF export.

### Phased Rollout Order

1. **Phase 1 — Performance & Quick UX Wins** *(ship first)*:
   - Replace full LLM generation inside `/api/verify-key` with a fast, zero-token metadata check + server/client abort timeouts so key verification finishes in ~150–300ms.
   - Server gzip/deflate compression + immutable `/assets/*` cache headers + `vite.config.ts` cleanup.
   - Code-split secondary views and lazy-load PDF export library on demand.
   - Upgrade live microphone capture to off-main-thread `AudioWorklet` (with `ScriptProcessor` fallback) and optimize base64 PCM conversion.
   - Slim MongoDB bootstrap via summary projection + on-demand session detail fetch + single-round-trip safe writes + single-flight index init.
   - Add evaluation timeout/error recovery cues, inline delete confirmation, and `M` / `Esc` keyboard shortcuts.
2. **Phase 2 — Progress Dashboard & Trend Charts**:
   - Upgrade History into a filterable Progress Dashboard with multi-dimension score trends, WPM target-band chart, filler rate trend, and per-track breakdown.
3. **Phase 3 — Multi-Question Full Mock Interview Loops**:
   - Add 2–5 question sequential Loop Mode, background per-round grading, persistent loop storage, unified Loop Summary view, and multi-round PDF export.

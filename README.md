# 🎤 MicDrop

**Earn it. Or we'll drop it for you.**

MicDrop is a live, anonymous feedback tool for speakers. The speaker creates a session and shares a 6-digit code (or QR code). The audience joins on their phones and taps **Engaged** or **Losing me** while the talk is happening. The speaker watches a live engagement gauge and gets a private alert when the room starts slipping away.

## How it works

1. **Create** – a signed-in speaker creates a session with a title, a start time and a grace period. The session gets a 6-digit code and a QR code.
2. **Join** – audience members open `/join`, type the code (or scan the QR code) and wait in a lobby. No account, no name.
3. **Go live** – the speaker presses **Start session**. Voting stays locked for the grace period, and both sides see a countdown.
4. **Vote** – each audience member taps **Engaged** or **Losing me** and can change the vote at any time. A vote can carry detail: a star rating, or the reason the talk is losing them.
5. **React** – the speaker sees the engagement score, both vote counts, how many people are in the room, the reasons people gave and the average rating. Below 40% engagement an alert appears on the speaker's screen only.
6. **End** – the speaker ends the session, the audience is disconnected and a report is saved.

Votes are only ever shown as totals. The gauge reflects the people who are connected right now: when someone leaves, their vote leaves with them.

## Features

### Live Q&A with upvotes

Audience members can ask questions anonymously from the voting page (up to 200 characters, 5 questions per person) and upvote each other's questions. The speaker sees the list ranked by upvotes and can mark a question as answered or remove it. Questions open when the session goes live.

### Reactions

Five one-tap reactions (👏 🔥 😂 🤯 ❤️) sit under the vote buttons. They float up over the speaker's gauge as they arrive, and running totals are shown next to it. Reactions go to the speaker only.

### Pulse check

Votes stay until someone changes them, so after a change of topic the gauge can be stale. **Pulse check** on the speaker's screen clears every vote and tells the audience the speaker is asking again. It can be used once every 20 seconds, and each one is marked on the engagement timeline.

### Engagement trend and session report

While a session is live the server samples the room every 10 seconds. The speaker sees the trend since going live, and when the session ends a report is stored with it:

- engagement over the whole session (with the 40% alert line and pulse-check markers) and audience size over time
- average, final and lowest engagement, how often the alert fired, peak audience and number of people who voted
- reasons behind "Losing me" votes, rating breakdown, reaction totals
- every question with its upvotes and whether it was answered
- a data table of the timeline and a CSV export

Reports open from the dashboard (**View report** on a completed session) at `/session/<code>/report`. The dashboard also shows the average engagement and total audience across all finished sessions.

Reports are built from what the server holds in memory while the session is live, so a backend restart in the middle of a session loses the part before the restart. Sessions that ended before this feature existed have no report.

## Tech stack

| Part | Stack |
| --- | --- |
| Frontend | React 18, TypeScript, Vite, Tailwind CSS, shadcn/ui (Radix), React Router, socket.io-client |
| Backend | Node.js, Express 5, Socket.IO, Mongoose (MongoDB) |
| Auth | JWT in an httpOnly cookie, passwords hashed with bcrypt |

## Project structure

```
MicDrop/
├── Backend/
│   ├── app.js                  # Express + Socket.IO entry point
│   ├── controllers/            # authController, sessionController
│   ├── middleware/             # authMiddleware (JWT cookie check)
│   ├── models/                 # user, session
│   ├── routes/                 # authRoutes, sessionRoutes
│   └── socket/socketHandler.js # live rooms, votes, feedback
└── Frontend/
    └── src/
        ├── pages/              # Landing, JoinSession, Auth, Dashboard, CreateSession,
        │                       # SpeakerDashboard, AudienceVoting, SessionReport, About, NotFound
        ├── components/         # Navbar, gauge, session share (QR), live/ (Q&A, reactions),
        │                       # charts/, shadcn/ui
        ├── context/            # AuthContext
        ├── hooks/
        └── lib/                # API client, session helpers, date helpers
```

## Getting started

### Prerequisites

- Node.js 22 (the `engines` field pins 22.15.1)
- npm
- A MongoDB database (local or Atlas)

### 1. Backend

```bash
cd Backend
npm install
cp .env.example .env    # then edit .env
npm run dev             # or: npm start
```

`Backend/.env`:

| Variable | What it is |
| --- | --- |
| `PORT` | Port for the API (default `3000`) |
| `MONGO_URL` | MongoDB connection string |
| `JWT_SECRET` | Secret used to sign login tokens |
| `CORS_ORIGIN` | URL of the frontend, e.g. `http://localhost:8080`. Several URLs can be listed, separated by commas |

### 2. Frontend

```bash
cd Frontend
npm install
cp .env.example .env    # VITE_API_URL=http://localhost:3000
npm run dev             # http://localhost:8080
```

`Frontend/.env`:

| Variable | What it is |
| --- | --- |
| `VITE_API_URL` | URL of the backend |

Other frontend scripts: `npm run build`, `npm run preview`, `npm run lint`.

### A note on cookies

The frontend and the API usually run on different origins, so the login cookie is sent as `SameSite=None; Secure`. In production both sides must be served over HTTPS, and browsers that block third-party cookies need the two to share a site (for example `app.example.com` and `api.example.com`).

## API

### Auth (`/api/auth`)

| Method | Path | Description |
| --- | --- | --- |
| POST | `/signup` | Create an account (`username`, `email`, `password`) |
| POST | `/login` | Log in (`email`, `password`) |
| POST | `/logout` | Log out |
| GET | `/me` | Current user (requires login) |

### Sessions (`/api/sessions`)

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| POST | `/` | speaker | Create a session (`title`, `scheduledFor`, `gracePeriod`) |
| GET | `/` | speaker | List your sessions (with report headline numbers) |
| GET | `/:sessionCode` | speaker | Get one of your sessions, including its full report (`summary`, `questions`) once it has ended |
| PATCH | `/:sessionCode/start` | speaker | Go live |
| PATCH | `/:sessionCode/end` | speaker | End the session and save its report |
| PUT | `/:id` | speaker | Edit an upcoming session |
| DELETE | `/:id` | speaker | Delete a session |
| POST | `/join` | public | Check that a code can be joined |
| GET | `/public/:sessionCode` | public | Title, status and timing of a session |

### Socket.IO events

| Direction | Event | Payload |
| --- | --- | --- |
| client → server | `join-session` | `sessionCode`, optional `{ role: "speaker", voterId }` |
| client → server | `submit-vote` | `{ sessionCode, voteType: "positive" \| "negative" }` |
| client → server | `submit-feedback` | `{ sessionCode, feedbackType, details: { rating } \| { issues } }` |
| server → room | `update-stats` | `{ audience, positive, negative }` |
| server → speaker | `feedback-summary` | `{ ratings, ratingCount, averageRating, issues }` |
| server → room | `session-started` | `{ startedAt, gracePeriod }` |
| server → room | `session-ended` | – |
| server → client | `vote-rejected` | `{ reason }` (voting is not open) |
| client → server | `send-reaction` | `{ sessionCode, reaction }` (`clap`, `fire`, `laugh`, `mind`, `heart`) |
| server → speaker | `reaction` | `{ reaction, totals }` |
| server → speaker | `reaction-totals` | totals so far, sent when the speaker joins |
| client → server | `ask-question` | `{ sessionCode, text }`, acknowledged with `{ ok, id \| message }` |
| client → server | `upvote-question` | `{ sessionCode, questionId }` (toggles) |
| speaker → server | `update-question` | `{ sessionCode, questionId, action: "answered" \| "reopen" \| "dismiss" }` |
| server → room | `questions-update` | `[{ id, text, votes, answered }]` |
| server → client | `my-questions` | `{ upvoted, asked }` ids for this audience member |
| speaker → server | `pulse-check` | `{ sessionCode }`, acknowledged with `{ ok, message? }` |
| server → room | `votes-reset` | – (votes were cleared by a pulse check) |
| server → speaker | `session-timeline` | `{ timeline, pulseChecks }` |
| server → speaker | `timeline-point` | `{ t, audience, positive, negative }` every 10 s |

Live numbers are kept in memory on the server, so run a single backend instance.

## Author

**Siddharth** – [@Siddh-03](https://github.com/Siddh-03)

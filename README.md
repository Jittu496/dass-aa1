# Felicity Event Management System (EMS)

> DASS Assignment 1 — Full-stack event management platform for IIIT Hyderabad's Felicity fest.

---

## Table of Contents

1. [Tech Stack & Libraries](#tech-stack--libraries)
2. [Advanced Features](#advanced-features)
3. [Setup & Installation](#setup--installation)
4. [Environment Variables](#environment-variables)
5. [Deployment](#deployment)

---

## Tech Stack & Libraries

### Backend

| Library / Module | Version | Justification |
|---|---|---|
| **express** | 4.x | Industry-standard HTTP framework for Node.js. Minimal, flexible, and well-supported — ideal for building RESTful APIs quickly. |
| **mongoose** | 8.x | ODM for MongoDB. Provides schema validation, virtuals, and query helpers that prevent inconsistent data shapes across the app. |
| **jsonwebtoken** | 9.x | Stateless JWT authentication. No session store needed; tokens are verified on every request via the `protect` middleware. |
| **bcryptjs** | 2.x | Password hashing. Pure-JS implementation (no native bindings) keeps the build simple across all environments. |
| **nodemailer** | 8.x | Sends ticket confirmation emails (Gmail SMTP or Ethereal test). Non-blocking fire-and-forget pattern so email failures never break the API response. |
| **qrcode** | 1.x | Generates QR code data-URLs server-side at ticket creation time. Embedded directly in the Ticket document — no separate file storage needed. |
| **socket.io** | 4.x | Real-time bi-directional communication for the Discussion Forum feature. Falls back to long-polling automatically on restricted networks. |
| **multer** | 1.x | Multipart form-data parser for payment proof image uploads. Configured with disk storage and unique filename generation. |
| **cors** | 2.x | Configured with a single allowed origin (`FRONTEND_ORIGIN`) and `credentials: true` to support cookie-based auth safely. |
| **cookie-parser** | 1.x | Parses `Cookie` headers. Enables `httpOnly` JWT storage for extra XSS protection on supported clients. |
| **dotenv** | 16.x | Loads `.env` into `process.env`. Keeps secrets out of source control. |
| **dns/promises** | (built-in) | Used during registration to validate non-IIIT email domains actually have MX records — prevents fake email domains. |

### Frontend

| Library / Module | Version | Justification |
|---|---|---|
| **react** | 18.x | Component-based UI library. Hooks (`useState`, `useEffect`, `useCallback`) handle all state and side-effects with no class components needed. |
| **react-router-dom** | 6.x | Client-side routing with `<Routes>`, `<Route>`, `useParams`, `useNavigate`. Nested `ProtectedRoute` / `RoleRoute` wrappers enforce auth and role guards. |
| **axios** | 1.x | HTTP client with request interceptors. A single `api/client.js` instance automatically attaches the JWT `Authorization` header to every request. |
| **socket.io-client** | 4.x | Connects to the backend Socket.IO server for real-time forum messages. Matches the server version exactly to avoid handshake issues. |
| **Vanilla CSS** | — | No UI framework used. Custom CSS variables (`--gold`, `--muted`) keep the design consistent without shipping a heavy component library. Glassmorphism, gradients, and micro-animations are hand-rolled for performance. |

---

## Advanced Features

### Tier A — 8 marks each (both implemented)

#### 1. Hackathon Team Registration

**Routes:** `GET/POST /api/teams`, `POST /api/teams/invite`, `POST /api/teams/join/:token`, `POST /api/teams/finalize/:teamId`  
**Pages:** `/team`, `/team/invites`

**What it does:**
- Team leader creates a team for a hackathon event; system generates a unique invite token.
- Leader shares the token; members accept/decline via email-style invite.
- Leader finalises when the team reaches the required size; a QR ticket is generated for every member in one atomic step.
- Duplicate joins, over-size teams, and cross-event joins are all rejected with clear error messages.

**Design decisions:**
- Invite tokens are stored on the `Team` document (not a separate collection) to keep queries fast.
- Finalisation atomically creates `Ticket` documents for all members so partial-success states are impossible.
- Frontend shows both "My Teams" and "Pending Invites" tabs so members don't need to remember invite codes.

**Justification:** IIIT Felicity hosts multiple hackathons simultaneously. Without a structured team workflow, organisers receive dozens of ad-hoc registration requests. This feature eliminates manual coordination entirely.

---

#### 2. QR Scanner & Attendance Tracking

**Routes:** `POST /api/tickets/scan`, `GET /api/tickets/attendance/:eventId`  
**Page:** `/org/scan`

**What it does:**
- Organiser opens the scan page, types or pastes the QR text (camera scanning supported via browser input).
- Backend validates the ticket: checks event match, participant existence, and "already checked-in" state.
- Successful scan records a `checkedInAt` timestamp and marks status `used`.
- Attendance dashboard shows total registered, total checked-in, and a per-ticket list exportable as CSV.

**Design decisions:**
- QR text encodes `ticketId|eventId|participantId` — all three are validated server-side so a ticket from a different event cannot be accepted.
- `409 Already checked-in` is returned for duplicate scans with the original check-in time, so organisers can distinguish double-scans from errors.
- CSV export is generated on demand (no pre-computation) to keep the data always fresh.

**Justification:** Felicity handles hundreds of registrations per event. Manual attendance is error-prone and slow. This feature eliminates paper lists and provides real-time headcount for organisers.

---

### Tier B — 6 marks each (both implemented)

#### 1. Real-Time Discussion Forum

**Routes:** `GET/POST/DELETE /api/forum/:eventId/messages`  
**Page:** `/forum`  
**Socket events:** `join`, `leave`, `newMessage`

**What it does:**
- Every event has a scoped forum thread visible to all logged-in users.
- New messages arrive via Socket.IO without page reload; message authors can delete their own posts.
- The forum room is identified by `event:<eventId>` — users can switch events without competing socket subscriptions.

**Design decisions:**
- Messages are persisted in MongoDB so history survives server restarts.
- Socket.IO `join/leave` events manage rooms server-side; the client only sends the eventId.
- REST API and Socket.IO share the same message format so either transport returns identical data.

**Justification:** Event announcements and participant questions currently flood WhatsApp groups. A scoped, real-time forum keeps discussions organised and searchable without leaving the platform.

---

#### 2. Organiser Password Reset Workflow

**Routes:** `POST /api/admin/password-reset/request`, `GET /api/admin/password-reset/all`, `POST /api/admin/password-reset/:id/approve`, `POST /api/admin/password-reset/:id/reject`  
**Pages:** `/org/reset` (organiser), `/admin/password-resets` (admin)

**What it does:**
- Organiser submits a reset request with a reason; status is `pending`.
- Admin reviews all pending requests, can approve (system auto-generates a new password shown once) or reject with a note.
- Organiser is notified of the outcome via status change in their request view.

**Design decisions:**
- New passwords are generated server-side (`crypto.randomBytes`) and hashed before storage — the plaintext is only returned once in the approve response.
- Requests are soft-stored (never deleted) so there is an audit trail of all reset activity.
- Organisers cannot reset their own passwords without admin approval — this matches the assignment spec and prevents account takeover.

**Justification:** As specified by the assignment. Organisers have no email-based self-service reset (their accounts are created by admin), so this supervised workflow is the only safe option.

---

### Tier C — 2 marks each (implemented)

#### 1. Anonymous Feedback System

**Routes:** `POST /api/feedback/:eventId`, `GET /api/feedback/:eventId/aggregate`, `GET /api/feedback/:eventId/export`  
**Pages:** `/feedback` (participant), `/org/feedback` (organiser)

**What it does:**
- Participants can submit a 1–5 star rating and optional comment after an event ends (`endDate` enforced server-side).
- Attendance check: only participants with a ticket for the event can submit.
- A `dedupKey` (SHA-256 of `userId+eventId`, never returned by the API) prevents duplicate submissions without storing the participant's identity in the feedback record.
- Organisers see: average rating (colour-coded), total responses, a star-distribution bar chart, filterable comment list, and CSV export.

**Design decisions:**
- `dedupKey` is marked `select: false` in Mongoose — it is literally impossible for the API to return it, ensuring true anonymity.
- Feedback is gated on `endDate` so participants cannot submit while the event is ongoing (prevents bias from incomplete experiences).
- Aggregate endpoint supports `?rating=` filter and `?page=&limit=` pagination for large comment sets.

**Justification:** Featherweight to implement but high value - organisers get actionable post-event data. True anonymity (not pseudonymity) was a deliberate choice to encourage honest responses.

---

## Setup & Installation

### Prerequisites

- Node.js ≥ 18
- npm ≥ 9
- MongoDB Atlas account (or local MongoDB)

### 1. Clone the repository

```bash
git clone <your-repo-url>
cd dass
```

### 2. Backend

```bash
cd backend
npm install
cp .env.example .env   # then fill in your values (see below)
npm run dev            # starts with nodemon on port 5000
```

### 3. Frontend

```bash
cd frontend
npm install
# create frontend/.env if REACT_APP_API_URL is not already set
npm start              # starts on port 3000
```

---

## Environment Variables

Create `backend/.env`:

```env
# Database
MONGO_URI=mongodb+srv://<user>:<pass>@cluster.mongodb.net/festDB

# Auth
JWT_SECRET=your_super_secret_key

# Server
PORT=5000
FRONTEND_ORIGIN=http://localhost:3000

# Admin seed account (created on first start)
ADMIN_EMAIL=admin@example.com
ADMIN_PASSWORD=initial_password

# Email (SMTP) — leave as-is to use Ethereal test mode
EMAIL_HOST=smtp.gmail.com
EMAIL_PORT=587
EMAIL_USER=your_gmail@gmail.com
EMAIL_PASS=your_16_char_app_password
EMAIL_FROM="Felicity EMS <your_gmail@gmail.com>"
```

> **Gmail App Password:** Google Account → Security → 2-Step Verification → App Passwords → Mail.  
> If `EMAIL_USER` / `EMAIL_PASS` are not set, the server auto-creates an Ethereal test account and logs a preview URL in the terminal for every email sent.

---

## Deployment

Deployed via **Vercel** (monorepo — frontend static + backend serverless).

See [`deployment.txt`](./deployment.txt) for live URLs.

**To deploy your own:**
1. Push to GitHub.
2. Import into [vercel.com](https://vercel.com).
3. Set the environment variables listed above in the Vercel dashboard.
4. Vercel reads `vercel.json` at the root automatically.

> ⚠️ File uploads (payment proofs) use local disk storage — these will not persist between Vercel serverless invocations. For a production deployment, migrate `multer` to use Cloudinary or AWS S3.
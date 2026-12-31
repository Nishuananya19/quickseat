# QuickSeat — Real-Time Event Ticket & Seat-Hold System

A full-stack event ticketing and seat-reservation platform built with **Next.js (App Router)**, **Node.js + Express 5**, **PostgreSQL**, **MongoDB**, and **Redis**, featuring row-level concurrency locking (`SELECT ... FOR UPDATE`) to prevent ticket overselling under high concurrency.

---

## 🛠️ Tech Stack
- **Frontend:** Next.js (App Router), React, TypeScript, Server Components, Server Actions (`useActionState`)
- **Backend:** Node.js, Express 5, TypeScript, Zod, JWT (Access + Refresh Tokens), bcryptjs
- **Databases & Caching:**
  - **PostgreSQL (Neon):** Users, Seats, Bookings (ACID transactions & row-level locking)
  - **MongoDB (Atlas):** Event Details & Activity Logs
  - **Redis (Upstash):** Login Rate Limiting (max 5 attempts/minute)

---

## 🚀 Local Setup Instructions

### 1. Clone the Repository
```bash
git clone <your-github-repo-url>
cd quickseat
```

### 2. Backend Setup
```bash
cd backend
npm install
```
Create a `.env` file inside `backend/`:
```env
PORT=5000
DATABASE_URL="your_neon_postgresql_url"
MONGO_URI="your_mongodb_atlas_url"
REDIS_URL="your_upstash_redis_url"
JWT_ACCESS_SECRET="your_access_secret_key"
JWT_REFRESH_SECRET="your_refresh_secret_key"
```
Start the backend server (automatically creates PostgreSQL tables on startup):
```bash
npm run dev
```

### 3. Run Concurrency Stress Test (50 Parallel Requests for 10 Seats)
Keep the backend server running, open a second terminal inside `backend/`, and execute:
```bash
npx tsx src/test-concurrency.ts
```
**Expected Output:** Exactly `10` bookings succeed (`201 Created`) and `40` fail (`409 Conflict`), proving zero overselling.

### 4. Frontend Setup
```bash
cd frontend
npm install
```
Create a `.env.local` file inside `frontend/`:
```env
NEXT_PUBLIC_API_URL=http://localhost:5000/api
```
Start the Next.js development server:
```bash
npm run dev
```
Open `http://localhost:3000` in your browser.

---

## 🧪 Test Accounts (Live & Local)
You can either register new accounts via `/login` -> **Register** tab or use these pre-seeded test credentials:
- **Admin (Approves Organizers):** `admin@test.com` / `123456`
- **Organizer (Creates & Publishes Events):** `org@test.com` / `123456`
- **Attendee (Holds & Books Tickets):** `user@test.com` / `123456`

---

## 🧠 Architectural Decision Notes

### 1. Why Dual Databases (PostgreSQL + MongoDB)?
- **PostgreSQL for Transactional State (`users`, `seats`, `bookings`):** Seat inventory and ticket bookings require strict ACID guarantees and relational integrity so no seat is double-booked.
- **MongoDB for Flexible & Append-Heavy Data (`events`, `activity_logs`):** Event metadata can evolve easily without schema migrations, and high-frequency audit logs (`EVENT_PUBLISHED`, `SEAT_BOOKED`, `BOOKING_CANCELLED`) write rapidly without slowing down transactional tables.

### 2. How Overselling Is Prevented (Concurrency Control)
- Both `/api/bookings/hold` and `/api/bookings/confirm` execute inside explicit PostgreSQL transactions (`BEGIN` ... `COMMIT`) using **`SELECT * FROM seats WHERE id = ANY(\$1) FOR UPDATE`**.
- `FOR UPDATE` acquires row-level locks on the requested seats. If 50 users attempt to book the final 10 seats at the exact same millisecond, PostgreSQL serializes access—allowing only the first valid transaction per seat to commit while rejecting competing requests with `409 Conflict`.

### 3. 10-Minute Hold Persistence Across Page Refreshes
- Instead of relying purely on client-side timers, the backend persists `hold_expires_at` (`NOW() + 10 minutes`) in PostgreSQL.
- On page reload, the frontend fetches the authoritative `hold_expires_at` timestamp from the API and computes the remaining countdown dynamically. Expired holds are automatically released before any seat availability check or new hold request.

### 4. Security & Rate Limiting
- **Redis Rate Limiter:** Protects `/api/auth/login` by tracking IP attempts with a 60-second TTL, returning `429 Too Many Requests` after 5 failed/repeated attempts.
- **RBAC & Approval Workflow:** Organizers default to `is_approved = false` upon registration and cannot create or publish events until explicitly approved by an `ADMIN`.

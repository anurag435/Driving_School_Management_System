# FirstGear — Driving School Management System (Pune)

A full-stack MERN application built for **FirstGear (Pune)** to manage enquiries, enrolments, fleet vehicles, learner fee tracking, and conflict-free driving lesson booking.

---

## Tech Stack

- **Frontend (`client/`):** React 19, Vite, Tailwind CSS v4, Axios, React Router v7
- **Backend (`server/`):** Node.js (ES modules), Express 5, Mongoose 9, MongoDB Atlas
- **Auth & Security:** `bcryptjs` password hashing, `jsonwebtoken` (JWT Bearer tokens), role-based access control (`owner`, `office`, `instructor`, `learner`)
- **Theme:** White + Deep Navy (`#0F2942`) & Road Amber (`#D97706`) with *Playfair Display* + *Plus Jakarta Sans*

---

## Core Features

1. **Role-Based Authentication + Quick Demo Login**
   - Normal registration (`POST /api/auth/register` — always creates `learner` accounts) & login (`POST /api/auth/login`).
   - One-click **Owner / Office / Instructor / Learner** quick login boxes for instant demos (uses the same real JWT & RBAC pipeline; disabled when `NODE_ENV=production` unless `ENABLE_DEMO_LOGIN=true`).
2. **Enquiries & Enrolment (Owner / Office)**
   - Create leads, search by name/phone/area, update status (`new`, `trial`, `lost`), delete non-enrolled enquiries, and enrol leads into learner packages (`two-wheeler`, `car`, `car-licence`, `refresher`).
   - Optional email field automatically links a registered learner account upon enrolment.
3. **Fleet, Learners & Fee Tracking (Owner / Office)**
   - Add Pune fleet vehicles and toggle `Active` / `Inactive`.
   - Track **Fees Collected** vs **Fees Pending** with one-click `Paid / Pending` toggle.
   - Link or unlink registered learner login emails directly from each learner card.
4. **Conflict-Free Lesson Booking (All Roles)**
   - Operating hours: **6:00 AM – 8:00 PM IST** (`Asia/Kolkata`).
   - Durations: **Car = 45 min** (3 × 15-min slots), **Scooter = 30 min** (2 × 15-min slots).
   - **Zero double-booking guarantee:** Every booking and move runs inside a **MongoDB transaction** creating 15-minute `Slot` documents with unique compound indexes:
     - `{ instructor: 1, startAt: 1 }` (unique)
     - `{ vehicle: 1, startAt: 1 }` (unique)
   - Moving a lesson releases old slots and inserts new ones atomically (supports overlapping moves of the same lesson).
   - **3-hour cancellation policy:** Cancelling `< 3 hours` before start frees the slots immediately **and still increments `lessonsUsed`** (`countedOnCancel: true`).
   - Instructors view their assigned schedule and mark lessons **Completed**.
   - Filter lessons by status (`all`, `booked`, `completed`, `cancelled`) and **date**.

---

## Project Structure

```text
Driving_School_Management_System/
├── client/
│   ├── index.html
│   └── src/
│       ├── api/axios.js                  # Axios client + JWT Bearer interceptor
│       ├── context/AuthContext.jsx       # Auth state, signIn, demoLogin, logout
│       ├── routes/ProtectedRoute.jsx     # Guards private routes
│       └── features/
│           ├── auth/AuthPage.jsx         # Login, register & 4-role quick access
│           ├── dashboard/Dashboard.jsx   # Role-aware tabbed shell
│           ├── enquiries/Enquiries.jsx   # Leads CRUD & enrolment
│           ├── fleet/FleetAndLearners.jsx# Fleet, fee tracking & login linking
│           └── lessons/LessonsView.jsx   # 15-min slot booking, move, cancel, complete
└── server/
    └── src/
        ├── app.js                        # Express routes & error handler
        ├── server.js                     # MongoDB connect + index init + listen
        ├── middleware/auth.js            # protect (JWT) & allow(...roles)
        ├── models/                       # User, Enquiry, Learner, Vehicle, Lesson, Slot
        ├── controllers/                  # authController, lessonController
        ├── routes/                       # authRoutes, enquiryRoutes, lessonRoutes
        ├── utils/                        # bookingRules (IST), ensureDemoData
        └── seed/                         # users.js, booking.js, demoData.js
```

---

## Setup (Windows PowerShell)

1. **Configure `server/.env`** (do not commit `.env`):
   - `MONGO_URI` — MongoDB Atlas connection string (replica set required for transactions)
   - `JWT_SECRET` — secret string used to sign JWTs
   - `PORT` — optional (defaults to `5000`)

2. **Install & seed demo data:**
   ```powershell
   cd server
   npm install
   npm run seed
   npm run dev
   ```

3. **Start the frontend (in a second terminal):**
   ```powershell
   cd client
   npm install
   npm run dev
   ```

4. **Demo Accounts (created by `npm run seed`, password `Password@123`):**
   - `owner@firstgear.in` (`owner`)
   - `office@firstgear.in` (`office`)
   - `rohan@firstgear.in`, `meera@firstgear.in`, `siddharth@firstgear.in` (`instructor`)
   - `aarav@firstgear.in`, `priya@firstgear.in`, `kabir@firstgear.in`, `neha@firstgear.in` (`learner`)

---

## Key API Endpoints

| Method | Route | Access | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Health check |
| `POST` | `/api/auth/register` | Public | Register new learner |
| `POST` | `/api/auth/login` | Public | Email/password login |
| `POST` | `/api/auth/demo-login` | Dev/Demo | Quick role login (`{ role }`) |
| `GET` | `/api/auth/me` | Auth | Restore logged-in user |
| `GET/POST` | `/api/enquiries` | Owner, Office | List & create enquiries |
| `PATCH/DELETE` | `/api/enquiries/:id` | Owner, Office | Update status or delete open enquiry |
| `POST` | `/api/enquiries/:id/enrol` | Owner, Office | Enrol & auto-link matching learner login |
| `GET` | `/api/lessons/meta` | Auth | Instructors, vehicles, learners, rules |
| `GET` | `/api/lessons/availability` | Auth | Open 15-min IST start times |
| `GET/POST` | `/api/lessons` | Auth / Staff, Learner | List or book lesson (transactional) |
| `PATCH` | `/api/lessons/:id/move` | Owner, Office, Learner | Move lesson atomically |
| `POST` | `/api/lessons/:id/cancel` | Owner, Office, Learner | Cancel (applies `< 3h` penalty rule) |
| `POST` | `/api/lessons/:id/complete` | Owner, Office, Instructor | Mark lesson completed |
| `GET/POST` | `/api/lessons/vehicles` | Owner, Office | List & add fleet vehicles |
| `PATCH` | `/api/lessons/vehicles/:id` | Owner, Office | Activate / deactivate vehicle |
| `GET` | `/api/lessons/unlinked-users` | Owner, Office | List registered learners without package |
| `PATCH` | `/api/lessons/learners/:id/link-user` | Owner, Office | Link / unlink learner login email |
| `PATCH` | `/api/lessons/learners/:id/fee` | Owner, Office | Toggle `Paid` / `Pending` fee status |

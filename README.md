# FirstGear — Driving School Management System (Pune)

A full-stack MERN application built for **FirstGear (Pune)** to manage the complete driving school lifecycle — enquiries, enrolments, conflict-free lesson booking, vehicle breakdown auto-reassignment, instructor skill ratings with shareable parent reports, GST part payments, Pune RTO licence tracking, digital signatures, and an exclusive Owner analytics dashboard.

---

## Tech Stack

- **Frontend (`client/`):** React 19, Vite, Tailwind CSS v4, Axios, React Router v7, HTML5 Canvas (Signature Pad)
- **Backend (`server/`):** Node.js (ES modules), Express 5, Mongoose 9, MongoDB Atlas (replica set transactions)
- **Auth & Security:** `bcryptjs` password hashing, `jsonwebtoken` (JWT Bearer tokens), 4-role RBAC (`owner`, `office`, `instructor`, `learner`), IDOR ownership checks, and unguessable tokens for read-only parent reports
- **Theme:** Ivory (`#F6F7F4`), Sage Green (`#3F5E4D`) & Warm Ochre (`#C27D38`) with persistent **Light & Dark Mode** (anti-flash script + `localStorage`), *Playfair Display* + *Plus Jakarta Sans*, left sidebar layout, loading skeletons, notification bell, and clean `@media print` styling

---

## Role Separation (RBAC)

| Role | Access Highlights |
| --- | --- |
| **Owner** | **Exclusive Owner Dashboard** (`GET /api/owner/overview` — income, GST, dues, enquiry conversion %, payment modes, instructor ratings, fleet utilization) + full Office access |
| **Office** | Enquiries & enrolment, bookings/moves/cancellations, vehicle breakdown auto-reassign, GST part payments, fleet/blocks, RTO dates, mock test, documents & signatures *(receives `403 Forbidden` on `/api/owner/overview`)* |
| **Instructor** | Assigned schedule (List & 6 AM–8 PM Timeline), WhatsApp reminder copy, **Complete & Rate** lessons with 1–5 skill ratings & progress notes (`steering`, `clutch`, `traffic`, `parking`, `signals`) |
| **Learner** | Package balance & RTO readiness strip (30-day LL wait / 6-month expiry), **Prefer woman instructor** booking filter, book/move/cancel (`< 3h` penalty), view instructor notes & ratings, shareable **Parent Progress Report** link, own GST bills, and digital signature pad |

---

## Core Features

1. **Authentication & Quick Demo Login**
   - Normal learner registration (`POST /api/auth/register` — always forces `role: 'learner'`), email/password login (`POST /api/auth/login`), and persistent session restoration (`GET /api/auth/me`).
   - One-click **Owner / Office / Instructor / Learner** quick login boxes (`POST /api/auth/demo-login`, disabled in production unless `ENABLE_DEMO_LOGIN=true`).
2. **Enquiries, Enrolment & Woman-Instructor Preference**
   - Create, search, update status (`new`, `trial`, `lost`), delete open enquiries, record `prefersFemaleInstructor`, and enrol into course packages (`two-wheeler`, `car`, `car-licence`, `refresher`).
   - Optional enquiry email **auto-links** a matching registered learner account on enrolment; staff can also manually **Link / Unlink** accounts under **Fleet, Billing & RTO**.
3. **Atomic Lesson Booking (6:00 AM – 8:00 PM IST)**
   - **Car:** 45 min (3 × 15-min slots) · **Scooter:** 30 min (2 × 15-min slots).
   - **Zero double-booking guarantee:** Every booking and move runs in a **MongoDB transaction** creating 15-minute `Slot` documents with partial unique compound indexes:
     - `{ instructor: 1, startAt: 1 }` (unique)
     - `{ vehicle: 1, startAt: 1 }` (unique)
   - Moving a lesson deletes old slots and claims new ones atomically (supports overlapping moves of the same lesson).
   - **3-hour cancellation rule:** Cancelling `< 3 hours` before start frees the slots immediately **and still counts as 1 used lesson** (`countedOnCancel: true`).
   - **Woman-instructor preference** toggle filters booking options to female instructors.
   - **List & Visual Timeline Grid** views, IST date filter, WhatsApp/SMS reminder copy, and printable schedule (`window.print()`).
4. **Vehicle Breakdown Auto-Reassignment & Time Blocking**
   - **Breakdown / Auto-Reassign** button (`POST /api/lessons/vehicles/:id/breakdown`) runs inside a transaction to find every overlapping booked lesson on the broken vehicle, move `Lesson.vehicle` + `Slot.vehicle` to a conflict-free spare car/scooter of the same type, flag `reassignedFrom`, and lock the broken vehicle's remaining slots.
   - **Maintenance / Leave Blocks** (`POST /api/lessons/blocks`) lock vehicle or instructor ranges using the exact same `Slot` unique indexes.
5. **Payments & GST Bills (Part Payments)**
   - Multiple **part payments** supported per learner inside transactions (`POST /api/payments`), auto-generating `FG-YYYY-xxxx` invoices with **18% GST breakdown (CGST 9% + SGST 9%)** and updating `amountPaid` / `balanceDue`.
   - Printable **Tax Invoice Modal** with full instalment history and remaining balance.
6. **Instructor Progress Notes, Skill Ratings & Parent View**
   - Instructors rate 5 driving skills (1–5) and add progress notes when completing (or editing) lessons.
   - Public read-only **Parent Progress Report** at `/progress/:token` (phones masked, printable) showing average skill ratings, mock test score, LL status, and lesson notes.
7. **Pune RTO Licence Dates, Mock Test, Documents & Digital Signature**
   - Automatically calculates **30-day mandatory wait** (`llIssuedDate + 30 days`) and **6-month expiry** (`llIssuedDate + 6 months`) with live badges (`30-day wait`, `DL Eligible`, `LL expires in Xd`, `LL Expired`).
   - Tracks **Mock Test** score (0–100), pass/fail status, and remarks; **5-item document checklist** (`Aadhaar`, `Age Proof`, `LL Copy`, `Photos`, `Form 1A`); and native **HTML5 Canvas Signature Pad** for staff and learners.
8. **Owner Executive Dashboard (Owner-Only)**
   - Income collected, pending dues, taxable base & GST collected, enquiry conversion funnel, payment mode split (`UPI`, `Cash`, `Card`, `Bank`), course revenue breakdown, instructor performance (with average skill rating), fleet utilization, and clickable GST invoices.

---

## Project Structure

```text
Driving_School_Management_System/
├── client/
│   ├── public/favicon.svg                  # Custom FirstGear Navy & Amber FG emblem
│   ├── index.html                          # Google Fonts + anti-flash dark mode script
│   └── src/
│       ├── api/axios.js                    # Axios instance + JWT Bearer interceptor
│       ├── context/
│       │   ├── AuthContext.jsx             # Auth state, signIn, demoLogin, logout
│       │   └── ThemeContext.jsx            # Persistent light/dark mode
│       ├── components/
│       │   ├── ConfirmModal.jsx            # Custom confirmation modal
│       │   ├── Icons.jsx                   # Zero-dependency SVG icons
│       │   ├── SignaturePad.jsx            # HTML5 Canvas signature pad
│       │   ├── ThemeToggle.jsx             # Sun/Moon toggle button
│       │   └── Toast.jsx                   # Floating toast notifications
│       ├── routes/ProtectedRoute.jsx       # Guards private routes
│       └── features/
│           ├── auth/AuthPage.jsx           # Login, register & 4-role quick access
│           ├── dashboard/Dashboard.jsx     # Role-aware tabbed shell (Owner tab exclusive)
│           ├── owner/OwnerDashboard.jsx    # Income, GST, dues, conversion & utilization
│           ├── enquiries/Enquiries.jsx     # Leads CRUD, female inst. pref & enrolment
│           ├── fleet/FleetAndLearners.jsx  # Fleet, Breakdown, Blocks, Billing, RTO, Docs, Sign
│           ├── lessons/
│           │   ├── LessonsView.jsx         # Booking, Move, Cancel, Rate, Bills, Signature
│           │   └── TimelineGrid.jsx        # Visual 6 AM–8 PM IST instructor schedule
│           ├── payments/GstBillModal.jsx   # Printable GST tax invoice modal
│           └── progress/ParentProgressPage.jsx # Public read-only /progress/:token report
└── server/
    └── src/
        ├── app.js                          # Express app, routes & error handler
        ├── server.js                       # MongoDB connect, index sync & listen
        ├── middleware/auth.js              # protect (JWT) & allow(...roles)
        ├── models/                         # User, Enquiry, Learner, Vehicle, Lesson, Slot, Block, Payment
        ├── controllers/                    # authController, lessonController, paymentController, ownerController
        ├── routes/                         # authRoutes, enquiryRoutes, lessonRoutes, paymentRoutes, ownerRoutes, publicRoutes
        ├── utils/                          # bookingRules (IST), licenceDates (GST + LL), ensureDemoData
        └── seed/                           # demoData.js, users.js, booking.js, concurrencyTest.js
```

---

## Setup (Windows PowerShell)

1. **Configure `server/.env`** *(do not commit `.env`)*:
   - `MONGO_URI` — MongoDB Atlas connection string (replica set required for transactions)
   - `JWT_SECRET` — secret string used to sign JWTs
   - `PORT` — optional (defaults to `5000`)

2. **Install, seed rich demo data & start backend:**
   ```powershell
   cd server
   npm install
   npm run seed
   npm run dev
   ```

3. **Start frontend (second terminal):**
   ```powershell
   cd client
   npm install
   npm run dev
   ```

4. **Prove zero double-booking under concurrency (optional):**
   ```powershell
   cd server
   npm run test:concurrency
   ```
   *(Fires 5 simultaneous `POST /api/lessons` requests for the exact same slot → expects **1 × `201`** and **4 × `409 Conflict`**, then auto-cleans up.)*

5. **Seeded Demo Accounts** *(password: `Password@123`, or use quick-login boxes on `/login`)*:
   - `owner@firstgear.in` (`owner`)
   - `office@firstgear.in` (`office`)
   - `rohan@firstgear.in` (`Rohan Singh`, `male`), `meera@firstgear.in` (`Meera Joshi`, `female`), `siddharth@firstgear.in` (`Siddharth Bhosale`, `male`) (`instructor`)
   - `aarav@firstgear.in`, `priya@firstgear.in`, `kabir@firstgear.in`, `neha@firstgear.in` (`learner`)

---

## Key API Endpoints

| Method | Route | Access | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Health check |
| `GET` | `/api/public/progress/:token` | Public | Read-only parent progress report |
| `POST` | `/api/auth/register` | Public | Register new learner |
| `POST` | `/api/auth/login` | Public | Email/password login |
| `POST` | `/api/auth/demo-login` | Dev/Demo | Quick role login (`{ role }`) |
| `GET` | `/api/auth/me` | Auth | Restore logged-in user |
| `GET` | `/api/owner/overview` | **Owner only** | Income, GST, dues, conversion & utilization |
| `GET/POST` | `/api/enquiries` | Owner, Office | List & create enquiries |
| `PATCH/DELETE` | `/api/enquiries/:id` | Owner, Office | Update status or delete open enquiry |
| `POST` | `/api/enquiries/:id/enrol` | Owner, Office | Enrol & auto-link matching learner login |
| `GET` | `/api/lessons/meta` | Auth | Instructors (with gender), vehicles, learners, licence info |
| `GET` | `/api/lessons/availability` | Auth | Open 15-min IST start times |
| `GET/POST` | `/api/lessons` | Auth / Staff, Learner | List or book lesson (transactional) |
| `PATCH` | `/api/lessons/:id/move` | Owner, Office, Learner | Move lesson atomically |
| `POST` | `/api/lessons/:id/cancel` | Owner, Office, Learner | Cancel (applies `< 3h` penalty rule) |
| `POST` | `/api/lessons/:id/complete` | Owner, Office, Instructor | Complete lesson + save note & skill ratings |
| `PATCH` | `/api/lessons/:id/progress` | Owner, Office, Instructor | Update progress note & 1–5 skill ratings |
| `PATCH` | `/api/lessons/my-signature` | Learner | Save own digital signature |
| `GET/POST` | `/api/lessons/vehicles` | Owner, Office | List & add fleet vehicles |
| `PATCH` | `/api/lessons/vehicles/:id` | Owner, Office | Activate / deactivate vehicle |
| `POST` | `/api/lessons/vehicles/:id/breakdown` | Owner, Office | Auto-reassign affected lessons & block vehicle |
| `GET/POST/DELETE` | `/api/lessons/blocks` | Staff (+Inst read) | Manage maintenance / leave slot blocks |
| `GET` | `/api/lessons/unlinked-users` | Owner, Office | List registered learners without package |
| `PATCH` | `/api/lessons/learners/:id/link-user` | Owner, Office | Link / unlink learner login email |
| `PATCH` | `/api/lessons/learners/:id/rto` | Owner, Office | Update LL date, mock test, docs, pref & signature |
| `GET/POST` | `/api/payments` | Staff (+Learner read) | List or record part/full GST payment |
| `GET` | `/api/payments/:id/bill` | Owner, Office, Learner | Printable GST bill (`CGST 9%` + `SGST 9%`) |

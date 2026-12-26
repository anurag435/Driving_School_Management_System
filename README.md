# FirstGear — Driving School Management System (Pune)

A full-stack MERN platform built for **FirstGear Driving School (Pune)** to replace WhatsApp chats and whiteboard timetables with one digital backbone — from a learner's first call to their permanent driving licence.

---

## Tech Stack

- **Frontend (`client/`):** React 19, Vite, Tailwind CSS v4, Axios, React Router v7, HTML5 Canvas (Signature Pad)
- **Backend (`server/`):** Node.js (ES modules), Express 5, Mongoose 9, MongoDB Atlas (replica set transactions)
- **Auth & Security:** `bcryptjs` password hashing, `jsonwebtoken` (JWT Bearer tokens), 4-role RBAC (`owner`, `office`, `instructor`, `learner`), IDOR ownership checks, and unguessable tokens for public read-only parent reports
- **Theme:** Warm **Wooden** palette (Parchment Cream `#F6F0E8`, Oak/Walnut `#6B4223`, Honey Teak `#B87A3E`) with persistent **Light & Dark Mode**, *Bricolage Grotesque* + *Inter*, and clean single-page `@media print` GST invoices

---

## Courses

| Course | Fee | Includes |
| --- | --- | --- |
| **Two-Wheeler** | **₹3,500** | 10 × 30-min scooter lessons + road signs class |
| **Car Learner** | **₹7,500** | 20 × 45-min dual-control car lessons, home pick-up, theory classes, 4 simulator sessions |
| **Car + Licence** | **₹10,500** | Everything in Car Learner + licence forms, RTO test booking (**₹1,000 govt. fee shown apart, 0% GST**), school car on test day |
| **Refresher** | **₹700 / lesson** | 1 × 60-min (one-hour) lesson for existing licence holders |

**Extra lessons** after a course are charged at **₹450 / lesson**.

---

## Roles & Sidebar Tabs

| Role | Sidebar Tabs | Key Powers |
| --- | --- | --- |
| **Owner** | `Overview`, `Learners`, `Lessons & Booking`, `Enquiries`, `Fleet & Blocks` | Exclusive **Monthly Summary** (`GET /api/owner/overview`: income, GST, govt. fee, dues, conversion %, first-try pass rate, instructor payouts, vehicle costs) + full Office access |
| **Office** | `Learners`, `Lessons & Booking`, `Enquiries`, `Fleet & Blocks` | Enquiries (Call/Walk-in/WhatsApp), enrol learners, collect part payments + GST bills, RTO dates, docs & signatures, booking, breakdowns, service/leave blocks, traffic fine tracer *(gets `403` on `/api/owner/overview`)* |
| **Instructor** | `My Schedule`, `Day Timeline` | View assigned classes (6 AM–8 PM IST), copy reminders, complete & rate past/started lessons (future lessons cannot be completed early) with 1–5 skill ratings & progress notes |
| **Learner** | `Lessons & Booking`, `Progress & Bills` | Book/move/cancel own classes (`< 3h` cancel still counts), woman-instructor filter, 3-step RTO stepper, Road Signs Practice Test, digital signature, sandbox online checkout, GST bills, and shareable Parent Progress Report |
| **Parent** *(public link)* | `/progress/:token` | Read-only progress report (masked phone number, skill averages, lesson notes, mock test & LL status) |

---

## Key Engineering Highlights

1. **Zero Double-Booking:** Every booking, move, leave block, and breakdown runs inside a **MongoDB transaction** using **15-minute `Slot` documents** with partial unique compound indexes (`{ instructor, startAt }` and `{ vehicle, startAt }`). Any collision aborts and returns `409 Conflict`.
2. **Breakdown Auto-Reassignment:** Reporting a breakdown (`POST /api/lessons/vehicles/:id/breakdown`) atomically moves overlapping booked lessons onto a free spare vehicle of the same type, increments `breakdownCount`, and locks the broken vehicle's slots.
3. **Time-Consistent Rules (IST):** Operating hours (`6:00 AM–8:00 PM IST`), 15-min boundaries, `< 3h` late-cancel counting, and preventing future lessons from being marked completed are all enforced on the server.
4. **GST Billing & Separate Government Fees:** Supports multiple part payments (`UPI`, `Cash`, `Card`, `Bank`) and sandbox online checkout (`POST /api/payments/gateway/*`), generating printable single-page `FG-YYYY-xxxx` GST invoices (`CGST 9% + SGST 9%`) with `₹1,000` government RTO fees separated at `0% GST`.
5. **Traffic Fine Driver Tracer:** `GET /api/lessons/vehicles/:id/driver-at?at=<ISO>` identifies the exact instructor and learner driving a vehicle at the timestamp of a fine.

---

## Assumptions

- **GST rate:** `18%` (`CGST 9% + SGST 9%`), inclusive in school fees; `₹1,000` government RTO fee on *Car + Licence* is pass-through (`0% GST`).
- **Instructor pay rate:** `₹300 / hour` default (`User.hourlyRate`).
- **WhatsApp enquiries:** Logged manually by office staff with source tag `whatsapp`; outgoing reminders use one-click copy.
- **Online payments:** Localhost sandbox checkout (no live merchant keys required).

---

## Setup (Windows PowerShell)

1. Configure `server/.env` (`MONGO_URI`, `JWT_SECRET`, optional `PORT=5000`). Do not commit `.env`.
2. Seed & start backend:
   ```powershell
   cd server
   npm install
   npm run seed
   npm run dev
   ```
3. Start frontend (second terminal):
   ```powershell
   cd client
   npm install
   npm run dev
   ```
4. Run 5-way concurrency proof (optional):
   ```powershell
   cd server
   npm run test:concurrency
   ```
   *(Fires 5 simultaneous bookings for the exact same slot → expects **1 × `201`** and **4 × `409 Conflict`**.)*

---

## Project Structure

```text
Driving_School_Management_System/
├── client/
│   ├── public/favicon.svg
│   ├── index.html
│   └── src/
│       ├── api/axios.js                        # Axios + JWT Bearer interceptor
│       ├── context/                            # AuthContext, ThemeContext
│       ├── components/                         # AnimatedNumber, ConfirmModal, Icons, NotificationBell, SignaturePad, Skeleton, ThemeToggle, Toast
│       ├── routes/ProtectedRoute.jsx
│       └── features/
│           ├── auth/AuthPage.jsx               # Login, register & 4-role quick demo login
│           ├── dashboard/Dashboard.jsx         # Role-aware sidebar layout
│           ├── owner/OwnerDashboard.jsx        # Monthly Summary (owner-only)
│           ├── learners/LearnersView.jsx       # Learners hub (add, fees, GST, RTO, docs, sign, extra lessons)
│           ├── enquiries/Enquiries.jsx         # Call / Walk-in / WhatsApp leads & enrol
│           ├── lessons/                        # LessonsView, TimelineGrid, PracticeTestCard
│           ├── fleet/FleetAndLearners.jsx      # Vehicles, breakdown reassign, leave blocks, fine tracer
│           ├── payments/                       # GstBillModal, PaymentGatewayModal
│           └── progress/ParentProgressPage.jsx # Public /progress/:token report
└── server/
    └── src/
        ├── app.js & server.js
        ├── middleware/auth.js                  # protect (JWT) & allow(...roles)
        ├── models/                             # User, Enquiry, Learner, Vehicle, VehicleExpense, Lesson, Slot, Block, Payment
        ├── controllers/                        # auth, lesson, payment, owner
        ├── routes/                             # auth, enquiry, lesson, payment, owner, public
        ├── utils/                              # courses, bookingRules, licenceDates, ensureDemoData
        └── seed/                               # demoData.js, concurrencyTest.js
```

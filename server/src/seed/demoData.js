import 'dotenv/config';
import crypto from 'node:crypto';
import mongoose from 'mongoose';
import User from '../models/User.js';
import Vehicle from '../models/Vehicle.js';
import Enquiry from '../models/Enquiry.js';
import Learner from '../models/Learner.js';
import Lesson from '../models/Lesson.js';
import Slot from '../models/Slot.js';
import Payment from '../models/Payment.js';
import { DURATION_BY_TYPE, buildSlotDocs, getIstParts } from '../utils/bookingRules.js';
import { DAY_MS, computeGstBreakdown } from '../utils/licenceDates.js';

const SEED_USERS = [
  { name: 'FirstGear Owner', email: 'owner@firstgear.in', password: 'Password@123', role: 'owner', gender: 'other' },
  { name: 'Front Desk Office', email: 'office@firstgear.in', password: 'Password@123', role: 'office', gender: 'other' },
  { name: 'Rohan Singh', email: 'rohan@firstgear.in', password: 'Password@123', role: 'instructor', gender: 'male' },
  { name: 'Meera Joshi', email: 'meera@firstgear.in', password: 'Password@123', role: 'instructor', gender: 'female' },
  { name: 'Siddharth Bhosale', email: 'siddharth@firstgear.in', password: 'Password@123', role: 'instructor', gender: 'male' },
  { name: 'Aarav Deshmukh', email: 'aarav@firstgear.in', password: 'Password@123', role: 'learner', gender: 'male' },
  { name: 'Priya Nair', email: 'priya@firstgear.in', password: 'Password@123', role: 'learner', gender: 'female' },
  { name: 'Kabir Patil', email: 'kabir@firstgear.in', password: 'Password@123', role: 'learner', gender: 'male' },
  { name: 'Neha Joshi', email: 'neha@firstgear.in', password: 'Password@123', role: 'learner', gender: 'female' },
];

const SEED_VEHICLES = [
  { name: 'Maruti Swift Dzire #1', type: 'car', registrationNo: 'MH-12-FG-1001', transmission: 'manual' },
  { name: 'Hyundai i10 Grand #2', type: 'car', registrationNo: 'MH-12-FG-1002', transmission: 'automatic' },
  { name: 'Maruti Baleno #3', type: 'car', registrationNo: 'MH-12-FG-1003', transmission: 'manual' },
  { name: 'Honda Activa 6G #1', type: 'scooter', registrationNo: 'MH-12-FG-2001', transmission: 'automatic' },
  { name: 'TVS Jupiter #2', type: 'scooter', registrationNo: 'MH-12-FG-2002', transmission: 'automatic' },
  { name: 'Suzuki Access 125 #3', type: 'scooter', registrationNo: 'MH-12-FG-2003', transmission: 'automatic' },
];

const daysAgo = (n) => new Date(Date.now() - n * DAY_MS);

const ENROLLED_SEED = [
  {
    email: 'aarav@firstgear.in',
    name: 'Aarav Deshmukh',
    phone: '9876543210',
    course: 'car-licence',
    fee: 10500,
    amountPaid: 10500,
    feePaid: true,
    lessonsTotal: 20,
    lessonsUsed: 2,
    hasLearnerLicence: true,
    llIssuedDate: daysAgo(45), // Eligible for permanent DL (passed 30-day wait)
    prefersFemaleInstructor: false,
    mockTestPassed: false,
    mockTestScore: 76,
    mockTestDate: daysAgo(2),
    mockTestRemarks: 'Strong lane discipline; practice parallel parking once more.',
    documents: {
      aadhaarSubmitted: true,
      ageProofSubmitted: true,
      llCopySubmitted: true,
      photosSubmitted: true,
      form1aSubmitted: true,
    },
    pickupAddress: 'Kothrud, Pune',
  },
  {
    email: 'priya@firstgear.in',
    name: 'Priya Nair',
    phone: '9822113344',
    course: 'two-wheeler',
    fee: 3500,
    amountPaid: 2000, // PART PAYMENT demo (₹1,500 due)
    feePaid: false,
    lessonsTotal: 10,
    lessonsUsed: 1,
    hasLearnerLicence: true,
    llIssuedDate: daysAgo(12), // Still in 30-day mandatory waiting period
    prefersFemaleInstructor: true,
    mockTestPassed: false,
    documents: {
      aadhaarSubmitted: true,
      ageProofSubmitted: true,
      llCopySubmitted: true,
      photosSubmitted: false,
      form1aSubmitted: false,
    },
    pickupAddress: 'Baner Road, Pune',
  },
  {
    email: 'kabir@firstgear.in',
    name: 'Kabir Patil',
    phone: '9765432199',
    course: 'car',
    fee: 7500,
    amountPaid: 2500, // PART PAYMENT demo (₹5,000 due)
    feePaid: false,
    lessonsTotal: 20,
    lessonsUsed: 0,
    hasLearnerLicence: false,
    prefersFemaleInstructor: false,
    mockTestPassed: false,
    documents: {
      aadhaarSubmitted: true,
      ageProofSubmitted: false,
      llCopySubmitted: false,
      photosSubmitted: true,
      form1aSubmitted: false,
    },
    pickupAddress: 'Viman Nagar, Pune',
  },
  {
    email: 'neha@firstgear.in',
    name: 'Neha Joshi',
    phone: '9890112233',
    course: 'car-licence',
    fee: 10500,
    amountPaid: 10500,
    feePaid: true,
    lessonsTotal: 20,
    lessonsUsed: 1,
    hasLearnerLicence: true,
    llIssuedDate: daysAgo(162), // Expiring soon (< 30 days left on 6-month validity!)
    prefersFemaleInstructor: true,
    mockTestPassed: true,
    mockTestScore: 91,
    mockTestDate: daysAgo(3),
    mockTestRemarks: 'Passed figure-8, hill start, and reverse gear smoothly.',
    documents: {
      aadhaarSubmitted: true,
      ageProofSubmitted: true,
      llCopySubmitted: true,
      photosSubmitted: true,
      form1aSubmitted: true,
    },
    pickupAddress: 'Koregaon Park, Pune',
  },
];

const OPEN_ENQUIRIES = [
  { name: 'Sneha Gokhale', email: 'sneha.g@example.com', phone: '9850123456', course: 'car-licence', hasLearnerLicence: false, prefersFemaleInstructor: true, pickupAddress: 'Aundh, Pune', status: 'new' },
  { name: 'Omkar Shinde', email: 'omkar.s@example.com', phone: '9823456789', course: 'two-wheeler', hasLearnerLicence: true, prefersFemaleInstructor: false, pickupAddress: 'Wakad, Pune', status: 'trial' },
  { name: 'Rutuja Kale', email: 'rutuja.k@example.com', phone: '9766554433', course: 'refresher', hasLearnerLicence: true, prefersFemaleInstructor: true, pickupAddress: 'Hinjewadi Phase 1, Pune', status: 'trial' },
  { name: 'Aniket More', email: 'aniket.m@example.com', phone: '9881122334', course: 'car', hasLearnerLicence: true, prefersFemaleInstructor: false, pickupAddress: 'Hadapsar, Pune', status: 'new' },
  { name: 'Devansh Sawant', email: 'devansh.s@example.com', phone: '9922001122', course: 'car', hasLearnerLicence: false, prefersFemaleInstructor: false, pickupAddress: 'Deccan Gymkhana, Pune', status: 'lost' },
];

const istDateAt = (daysFromToday, timeHHMM) => {
  const target = new Date(Date.now() + daysFromToday * DAY_MS);
  const { dateKey } = getIstParts(target);
  return new Date(`${dateKey}T${timeHHMM}:00+05:30`);
};

await mongoose.connect(process.env.MONGO_URI);
await Promise.all([
  User.init(),
  Vehicle.init(),
  Enquiry.init(),
  Learner.init(),
  Lesson.init(),
  Slot.init(),
  Payment.init(),
]);

// 1. Users (+ backfill gender)
const userMap = {};
for (const u of SEED_USERS) {
  let doc = await User.findOne({ email: u.email });
  if (!doc) doc = await User.create(u);
  else if (!doc.gender || doc.gender === 'other') {
    if (u.gender !== 'other') {
      doc.gender = u.gender;
      await doc.save();
    }
  }
  userMap[u.email] = doc;
}

// 2. Vehicles
const vehicleMap = {};
for (const v of SEED_VEHICLES) {
  let doc = await Vehicle.findOne({ registrationNo: v.registrationNo });
  if (!doc) doc = await Vehicle.create(v);
  vehicleMap[v.registrationNo] = doc;
}

// 3. Enrolled learners + matching enquiries (+ backfill new fields)
const learnerMap = {};
for (const l of ENROLLED_SEED) {
  let enquiry = await Enquiry.findOne({ phone: l.phone });
  if (!enquiry) {
    enquiry = await Enquiry.create({
      name: l.name,
      email: l.email,
      phone: l.phone,
      course: l.course,
      hasLearnerLicence: l.hasLearnerLicence,
      prefersFemaleInstructor: l.prefersFemaleInstructor,
      pickupAddress: l.pickupAddress,
      status: 'enrolled',
    });
  } else {
    if (enquiry.status !== 'enrolled') enquiry.status = 'enrolled';
    if (!enquiry.email) enquiry.email = l.email;
    if (l.prefersFemaleInstructor && !enquiry.prefersFemaleInstructor) {
      enquiry.prefersFemaleInstructor = true;
    }
    await enquiry.save();
  }

  let learner = await Learner.findOne({ enquiry: enquiry._id });
  if (!learner) {
    learner = await Learner.create({
      enquiry: enquiry._id,
      user: userMap[l.email]._id,
      email: l.email,
      name: l.name,
      phone: l.phone,
      course: l.course,
      fee: l.fee,
      amountPaid: l.amountPaid,
      feePaid: l.feePaid,
      lessonsTotal: l.lessonsTotal,
      lessonsUsed: l.lessonsUsed,
      hasLearnerLicence: l.hasLearnerLicence,
      llIssuedDate: l.llIssuedDate,
      prefersFemaleInstructor: l.prefersFemaleInstructor,
      mockTestPassed: l.mockTestPassed,
      mockTestScore: l.mockTestScore,
      mockTestDate: l.mockTestDate,
      mockTestRemarks: l.mockTestRemarks,
      documents: l.documents,
      parentShareToken: crypto.randomBytes(12).toString('hex'),
      pickupAddress: l.pickupAddress,
    });
  } else {
    let changed = false;
    if (!learner.user) {
      learner.user = userMap[l.email]._id;
      learner.email = l.email;
      changed = true;
    }
    if (!learner.parentShareToken) {
      learner.parentShareToken = crypto.randomBytes(12).toString('hex');
      changed = true;
    }
    if (l.llIssuedDate && !learner.llIssuedDate) {
      learner.llIssuedDate = l.llIssuedDate;
      changed = true;
    }
    if (l.prefersFemaleInstructor && !learner.prefersFemaleInstructor) {
      learner.prefersFemaleInstructor = true;
      changed = true;
    }
    if (l.mockTestScore !== undefined && learner.mockTestScore === undefined) {
      learner.mockTestScore = l.mockTestScore;
      learner.mockTestDate = l.mockTestDate;
      learner.mockTestRemarks = l.mockTestRemarks;
      if (l.mockTestPassed) learner.mockTestPassed = true;
      changed = true;
    }
    if (!learner.documents?.aadhaarSubmitted && l.documents?.aadhaarSubmitted) {
      learner.documents = l.documents;
      changed = true;
    }
    if ((learner.amountPaid || 0) === 0 && l.amountPaid > 0) {
      learner.amountPaid = l.amountPaid;
      learner.feePaid = l.feePaid;
      changed = true;
    }
    if (changed) await learner.save();
  }
  learnerMap[l.email] = learner;
}

// 4. Open / trial / lost enquiries
for (const e of OPEN_ENQUIRIES) {
  const existing = await Enquiry.findOne({ phone: e.phone });
  if (!existing) {
    await Enquiry.create({
      ...e,
      trialAt: e.status === 'trial' ? istDateAt(2, '10:00') : undefined,
    });
  }
}

// 5. Realistic Lessons + 15-min Slots + skill ratings on completed lessons
const lessonSeeds = [
  {
    learner: learnerMap['aarav@firstgear.in'],
    instructor: userMap['rohan@firstgear.in'],
    vehicle: vehicleMap['MH-12-FG-1001'],
    startAt: istDateAt(1, '07:00'),
    status: 'booked',
    notes: 'Focus on clutch control & hill start (Kothrud)',
  },
  {
    learner: learnerMap['priya@firstgear.in'],
    instructor: userMap['meera@firstgear.in'],
    vehicle: vehicleMap['MH-12-FG-2001'],
    startAt: istDateAt(1, '08:00'),
    status: 'booked',
    notes: 'Figure-8 practice and indicator discipline',
  },
  {
    learner: learnerMap['kabir@firstgear.in'],
    instructor: userMap['rohan@firstgear.in'],
    vehicle: vehicleMap['MH-12-FG-1002'],
    startAt: istDateAt(1, '09:30'),
    status: 'booked',
    notes: 'Intro to automatic traffic lane switching',
  },
  {
    learner: learnerMap['neha@firstgear.in'],
    instructor: userMap['siddharth@firstgear.in'],
    vehicle: vehicleMap['MH-12-FG-1003'],
    startAt: istDateAt(1, '16:00'),
    status: 'booked',
    notes: 'Highway merging & mirror checks (Koregaon Park)',
  },
  {
    learner: learnerMap['aarav@firstgear.in'],
    instructor: userMap['meera@firstgear.in'],
    vehicle: vehicleMap['MH-12-FG-1001'],
    startAt: istDateAt(2, '17:30'),
    status: 'booked',
    notes: 'Parallel parking & reverse gear drill',
  },
  {
    learner: learnerMap['neha@firstgear.in'],
    instructor: userMap['siddharth@firstgear.in'],
    vehicle: vehicleMap['MH-12-FG-2003'],
    startAt: istDateAt(3, '07:30'),
    status: 'booked',
    notes: 'Scooter balance & slope braking refresher',
  },
  {
    learner: learnerMap['priya@firstgear.in'],
    instructor: userMap['meera@firstgear.in'],
    vehicle: vehicleMap['MH-12-FG-2002'],
    startAt: istDateAt(-1, '09:00'),
    status: 'completed',
    notes: 'Completed balance & braking test',
    progressNote: 'Great balance on slow turns! Practice mirror checks before left turns.',
    skills: { steering: 4, clutch: 5, traffic: 3, parking: 4, signals: 4 },
  },
  {
    learner: learnerMap['aarav@firstgear.in'],
    instructor: userMap['rohan@firstgear.in'],
    vehicle: vehicleMap['MH-12-FG-1001'],
    startAt: istDateAt(-2, '07:30'),
    status: 'completed',
    notes: 'Steering control on quiet campus loop',
    progressNote: 'Smooth steering and calm gear shifts. Work on clutch biting point on slopes.',
    skills: { steering: 5, clutch: 3, traffic: 4, parking: 3, signals: 5 },
  },
  {
    learner: learnerMap['neha@firstgear.in'],
    instructor: userMap['siddharth@firstgear.in'],
    vehicle: vehicleMap['MH-12-FG-1003'],
    startAt: istDateAt(-1, '18:00'),
    status: 'cancelled',
    countedOnCancel: true,
    cancelledAt: istDateAt(-1, '16:30'),
    notes: 'Late cancel demo (1.5h before start — counted)',
  },
];

let createdLessons = 0;
for (const item of lessonSeeds) {
  const durationMinutes = DURATION_BY_TYPE[item.vehicle.type];
  const endAt = new Date(item.startAt.getTime() + durationMinutes * 60 * 1000);
  const exists = await Lesson.findOne({ learner: item.learner._id, startAt: item.startAt });
  if (exists) {
    if (item.skills && !exists.skills) {
      exists.skills = item.skills;
      exists.progressNote = item.progressNote;
      exists.ratedAt = new Date();
      await exists.save();
    }
    continue;
  }

  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      const [lesson] = await Lesson.create(
        [
          {
            learner: item.learner._id,
            instructor: item.instructor._id,
            vehicle: item.vehicle._id,
            vehicleType: item.vehicle.type,
            startAt: item.startAt,
            endAt,
            durationMinutes,
            status: item.status,
            countedOnCancel: item.countedOnCancel || false,
            cancelledAt: item.cancelledAt || undefined,
            notes: item.notes,
            progressNote: item.progressNote,
            skills: item.skills,
            ratedAt: item.skills ? new Date() : undefined,
          },
        ],
        { session }
      );
      if (item.status === 'booked') {
        const slots = buildSlotDocs({
          lessonId: lesson._id,
          instructorId: item.instructor._id,
          vehicleId: item.vehicle._id,
          startAt: item.startAt,
          durationMinutes,
        });
        await Slot.insertMany(slots, { session });
      }
      createdLessons++;
    });
  } catch (err) {
    if (err.code === 11000) {
      console.log(`Skipped conflicting lesson seed at ${item.startAt.toISOString()}`);
    } else {
      throw err;
    }
  } finally {
    await session.endSession();
  }
}

// 6. Seed GST Payments (including part payments) if none exist
const existingPayments = await Payment.countDocuments();
if (existingPayments === 0) {
  const paymentSeeds = [
    { learner: learnerMap['aarav@firstgear.in'], amount: 5500, method: 'upi', reference: 'UPI-FG-1001', note: 'Advance booking instalment', paidAt: daysAgo(15) },
    { learner: learnerMap['aarav@firstgear.in'], amount: 5000, method: 'card', reference: 'POS-FG-1002', note: 'Balance cleared', paidAt: daysAgo(5) },
    { learner: learnerMap['priya@firstgear.in'], amount: 2000, method: 'upi', reference: 'UPI-FG-1003', note: 'Part payment (₹1,500 due)', paidAt: daysAgo(10) },
    { learner: learnerMap['kabir@firstgear.in'], amount: 2500, method: 'cash', reference: 'CASH-01', note: 'Registration part payment', paidAt: daysAgo(7) },
    { learner: learnerMap['neha@firstgear.in'], amount: 10500, method: 'bank', reference: 'NEFT-FG-1005', note: 'Full Car + Licence fee', paidAt: daysAgo(20) },
  ];

  const year = new Date().getFullYear();
  let seq = 1;
  for (const p of paymentSeeds) {
    const invoiceNo = `FG-${year}-${String(seq++).padStart(4, '0')}`;
    const gst = computeGstBreakdown(p.amount, 18);
    await Payment.create({
      invoiceNo,
      learner: p.learner._id,
      recordedBy: userMap['office@firstgear.in']._id,
      ...gst,
      method: p.method,
      reference: p.reference,
      note: p.note,
      paidAt: p.paidAt,
    });
  }
}

console.log({
  users: await User.countDocuments(),
  vehicles: await Vehicle.countDocuments(),
  enquiries: await Enquiry.countDocuments(),
  learners: await Learner.countDocuments(),
  lessons: await Lesson.countDocuments(),
  slots: await Slot.countDocuments(),
  payments: await Payment.countDocuments(),
  lessonsAddedThisRun: createdLessons,
});

await mongoose.disconnect();
console.log('Full demo data seed complete.');

import 'dotenv/config';
import mongoose from 'mongoose';
import User from '../models/User.js';
import Vehicle from '../models/Vehicle.js';
import Enquiry from '../models/Enquiry.js';
import Learner from '../models/Learner.js';
import Lesson from '../models/Lesson.js';
import Slot from '../models/Slot.js';
import { DURATION_BY_TYPE, buildSlotDocs, getIstParts } from '../utils/bookingRules.js';

const SEED_USERS = [
  { name: 'FirstGear Owner', email: 'owner@firstgear.in', password: 'Password@123', role: 'owner' },
  { name: 'Front Desk Office', email: 'office@firstgear.in', password: 'Password@123', role: 'office' },
  { name: 'Rohan Kulkarni', email: 'rohan@firstgear.in', password: 'Password@123', role: 'instructor' },
  { name: 'Meera Joshi', email: 'meera@firstgear.in', password: 'Password@123', role: 'instructor' },
  { name: 'Siddharth Bhosale', email: 'siddharth@firstgear.in', password: 'Password@123', role: 'instructor' },
  { name: 'Aarav Deshmukh', email: 'aarav@firstgear.in', password: 'Password@123', role: 'learner' },
  { name: 'Priya Nair', email: 'priya@firstgear.in', password: 'Password@123', role: 'learner' },
  { name: 'Kabir Patil', email: 'kabir@firstgear.in', password: 'Password@123', role: 'learner' },
  { name: 'Neha Joshi', email: 'neha@firstgear.in', password: 'Password@123', role: 'learner' },
];

const SEED_VEHICLES = [
  { name: 'Maruti Swift Dzire #1', type: 'car', registrationNo: 'MH-12-FG-1001', transmission: 'manual' },
  { name: 'Hyundai i10 Grand #2', type: 'car', registrationNo: 'MH-12-FG-1002', transmission: 'automatic' },
  { name: 'Maruti Baleno #3', type: 'car', registrationNo: 'MH-12-FG-1003', transmission: 'manual' },
  { name: 'Honda Activa 6G #1', type: 'scooter', registrationNo: 'MH-12-FG-2001', transmission: 'automatic' },
  { name: 'TVS Jupiter #2', type: 'scooter', registrationNo: 'MH-12-FG-2002', transmission: 'automatic' },
  { name: 'Suzuki Access 125 #3', type: 'scooter', registrationNo: 'MH-12-FG-2003', transmission: 'automatic' },
];

const ENROLLED_SEED = [
  {
    email: 'aarav@firstgear.in',
    name: 'Aarav Deshmukh',
    phone: '9876543210',
    course: 'car-licence',
    fee: 10500,
    feePaid: true,
    lessonsTotal: 20,
    lessonsUsed: 2,
    hasLearnerLicence: true,
    pickupAddress: 'Kothrud, Pune',
  },
  {
    email: 'priya@firstgear.in',
    name: 'Priya Nair',
    phone: '9822113344',
    course: 'two-wheeler',
    fee: 3500,
    feePaid: true,
    lessonsTotal: 10,
    lessonsUsed: 1,
    hasLearnerLicence: true,
    pickupAddress: 'Baner Road, Pune',
  },
  {
    email: 'kabir@firstgear.in',
    name: 'Kabir Patil',
    phone: '9765432199',
    course: 'car',
    fee: 7500,
    feePaid: false,
    lessonsTotal: 20,
    lessonsUsed: 0,
    hasLearnerLicence: false,
    pickupAddress: 'Viman Nagar, Pune',
  },
  {
    email: 'neha@firstgear.in',
    name: 'Neha Joshi',
    phone: '9890112233',
    course: 'car-licence',
    fee: 10500,
    feePaid: true,
    lessonsTotal: 20,
    lessonsUsed: 1,
    hasLearnerLicence: true,
    pickupAddress: 'Koregaon Park, Pune',
  },
];

const OPEN_ENQUIRIES = [
  { name: 'Sneha Gokhale', email: 'sneha.g@example.com', phone: '9850123456', course: 'car-licence', hasLearnerLicence: false, pickupAddress: 'Aundh, Pune', status: 'new' },
  { name: 'Omkar Shinde', email: 'omkar.s@example.com', phone: '9823456789', course: 'two-wheeler', hasLearnerLicence: true, pickupAddress: 'Wakad, Pune', status: 'trial' },
  { name: 'Rutuja Kale', email: 'rutuja.k@example.com', phone: '9766554433', course: 'refresher', hasLearnerLicence: true, pickupAddress: 'Hinjewadi Phase 1, Pune', status: 'trial' },
  { name: 'Aniket More', email: 'aniket.m@example.com', phone: '9881122334', course: 'car', hasLearnerLicence: true, pickupAddress: 'Hadapsar, Pune', status: 'new' },
  { name: 'Devansh Sawant', email: 'devansh.s@example.com', phone: '9922001122', course: 'car', hasLearnerLicence: false, pickupAddress: 'Deccan Gymkhana, Pune', status: 'lost' },
];

const istDateAt = (daysFromToday, timeHHMM) => {
  const target = new Date(Date.now() + daysFromToday * 24 * 60 * 60 * 1000);
  const { dateKey } = getIstParts(target);
  return new Date(`${dateKey}T${timeHHMM}:00+05:30`);
};

await mongoose.connect(process.env.MONGO_URI);
await Promise.all([User.init(), Vehicle.init(), Enquiry.init(), Learner.init(), Lesson.init(), Slot.init()]);

// 1. Users
const userMap = {};
for (const u of SEED_USERS) {
  let doc = await User.findOne({ email: u.email });
  if (!doc) doc = await User.create(u);
  userMap[u.email] = doc;
}

// 2. Vehicles
const vehicleMap = {};
for (const v of SEED_VEHICLES) {
  let doc = await Vehicle.findOne({ registrationNo: v.registrationNo });
  if (!doc) doc = await Vehicle.create(v);
  vehicleMap[v.registrationNo] = doc;
}

// 3. Enrolled learners + matching enquiries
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
      pickupAddress: l.pickupAddress,
      status: 'enrolled',
    });
  } else {
    if (enquiry.status !== 'enrolled') enquiry.status = 'enrolled';
    if (!enquiry.email) enquiry.email = l.email;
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
      feePaid: l.feePaid,
      lessonsTotal: l.lessonsTotal,
      lessonsUsed: l.lessonsUsed,
      hasLearnerLicence: l.hasLearnerLicence,
      pickupAddress: l.pickupAddress,
    });
  } else {
    let changed = false;
    if (!learner.user) {
      learner.user = userMap[l.email]._id;
      learner.email = l.email;
      changed = true;
    }
    if (learner.feePaid === undefined) {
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

// 5. Realistic Lessons + 15-min Slots (skip if already created)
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
  },
  {
    learner: learnerMap['aarav@firstgear.in'],
    instructor: userMap['rohan@firstgear.in'],
    vehicle: vehicleMap['MH-12-FG-1001'],
    startAt: istDateAt(-2, '07:30'),
    status: 'completed',
    notes: 'Steering control on quiet campus loop',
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
  if (exists) continue;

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

console.log({
  users: await User.countDocuments(),
  vehicles: await Vehicle.countDocuments(),
  enquiries: await Enquiry.countDocuments(),
  learners: await Learner.countDocuments(),
  lessons: await Lesson.countDocuments(),
  slots: await Slot.countDocuments(),
  lessonsAddedThisRun: createdLessons,
});

await mongoose.disconnect();
console.log('Full demo data seed complete.');

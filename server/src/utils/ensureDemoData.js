import User from '../models/User.js';
import Vehicle from '../models/Vehicle.js';
import Enquiry from '../models/Enquiry.js';
import Learner from '../models/Learner.js';

export const DEMO_ACCOUNTS = {
  owner: { name: 'FirstGear Owner', email: 'owner@firstgear.in', role: 'owner', gender: 'other' },
  office: { name: 'Front Desk Office', email: 'office@firstgear.in', role: 'office', gender: 'other' },
  instructor: { name: 'Rohan Singh', email: 'rohan@firstgear.in', role: 'instructor', gender: 'male' },
  learner: { name: 'Aarav Learner', email: 'aarav@firstgear.in', role: 'learner', gender: 'male' },
};

const DEMO_PASSWORD = 'Password@123';

const DEFAULT_VEHICLES = [
  { name: 'Maruti Swift Dzire #1', type: 'car', registrationNo: 'MH-12-FG-1001', transmission: 'manual' },
  { name: 'Hyundai i10 Grand #2', type: 'car', registrationNo: 'MH-12-FG-1002', transmission: 'automatic' },
  { name: 'Honda Activa 6G #1', type: 'scooter', registrationNo: 'MH-12-FG-2001', transmission: 'automatic' },
  { name: 'TVS Jupiter #2', type: 'scooter', registrationNo: 'MH-12-FG-2002', transmission: 'automatic' },
];

export async function ensureDemoUser(role) {
  const spec = DEMO_ACCOUNTS[role];
  if (!spec) return null;

  let user = await User.findOne({ email: spec.email });
  if (!user) {
    user = await User.create({ ...spec, password: DEMO_PASSWORD });
  }

  // Ensure demo vehicles exist so lesson booking works right away on fresh DBs
  const vehicleCount = await Vehicle.countDocuments();
  if (vehicleCount === 0) {
    await Vehicle.insertMany(DEFAULT_VEHICLES, { ordered: false }).catch(() => {});
  }

  if (role === 'learner') {
    await ensureLearnerProfile(user);
  }

  return user;
}

async function ensureLearnerProfile(learnerUser) {
  const linked = await Learner.findOne({ user: learnerUser._id });
  if (linked) return linked;

  let enquiry = await Enquiry.findOne({ phone: '9876543210' });
  if (!enquiry) {
    enquiry = await Enquiry.create({
      name: learnerUser.name,
      phone: '9876543210',
      course: 'car-licence',
      hasLearnerLicence: true,
      pickupAddress: 'Kothrud, Pune',
      status: 'enrolled',
    });
  }

  const existing = await Learner.findOne({ enquiry: enquiry._id });
  if (existing) {
    existing.user = learnerUser._id;
    existing.email = learnerUser.email;
    await existing.save();
    return existing;
  }

  return Learner.create({
    enquiry: enquiry._id,
    user: learnerUser._id,
    email: learnerUser.email,
    name: learnerUser.name,
    phone: '9876543210',
    course: 'car-licence',
    fee: 10500,
    lessonsTotal: 20,
    lessonsUsed: 0,
    hasLearnerLicence: true,
    pickupAddress: 'Kothrud, Pune',
  });
}

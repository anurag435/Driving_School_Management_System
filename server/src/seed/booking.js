import 'dotenv/config';
import mongoose from 'mongoose';
import User from '../models/User.js';
import Vehicle from '../models/Vehicle.js';
import Enquiry from '../models/Enquiry.js';
import Learner from '../models/Learner.js';
import Lesson from '../models/Lesson.js';
import Slot from '../models/Slot.js';

const VEHICLES = [
  { name: 'Maruti Swift Dzire #1', type: 'car', registrationNo: 'MH-12-FG-1001', transmission: 'manual' },
  { name: 'Hyundai i10 Grand #2', type: 'car', registrationNo: 'MH-12-FG-1002', transmission: 'automatic' },
  { name: 'Honda Activa 6G #1', type: 'scooter', registrationNo: 'MH-12-FG-2001', transmission: 'automatic' },
  { name: 'TVS Jupiter #2', type: 'scooter', registrationNo: 'MH-12-FG-2002', transmission: 'automatic' },
];

await mongoose.connect(process.env.MONGO_URI);

// Pre-build collections & unique indexes so MongoDB transactions never fail on DDL
await Promise.all([Vehicle.init(), Lesson.init(), Slot.init(), Learner.init()]);
console.log('Verified booking collections and unique indexes.');

for (const data of VEHICLES) {
  const existing = await Vehicle.findOne({ registrationNo: data.registrationNo });
  if (existing) {
    console.log(`Skipped vehicle (exists): ${data.registrationNo}`);
    continue;
  }
  await Vehicle.create(data);
  console.log(`Created vehicle: ${data.name} (${data.registrationNo})`);
}

// Link seeded learner user to an enrolled Learner profile for quick booking testing
const learnerUser = await User.findOne({ email: 'aarav@firstgear.in' });
if (learnerUser) {
  let learner = await Learner.findOne({ user: learnerUser._id });
  if (!learner) {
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
    learner = await Learner.findOne({ enquiry: enquiry._id });
    if (learner) {
      learner.user = learnerUser._id;
      learner.email = learnerUser.email;
      await learner.save();
      console.log(`Linked existing learner profile to ${learnerUser.email}`);
    } else {
      await Learner.create({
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
      console.log(`Created enrolled learner profile for ${learnerUser.email}`);
    }
  } else {
    console.log(`Skipped learner profile (already linked): ${learnerUser.email}`);
  }
} else {
  console.log('Note: run "node src/seed/users.js" first to create aarav@firstgear.in and instructors.');
}

await mongoose.disconnect();
console.log('Booking seed complete.');

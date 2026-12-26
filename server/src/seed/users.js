import 'dotenv/config';
import mongoose from 'mongoose';
import User from '../models/User.js';

const SEED_USERS = [
  { name: 'FirstGear Owner', email: 'owner@firstgear.in', password: 'Password@123', role: 'owner' },
  { name: 'Front Desk Office', email: 'office@firstgear.in', password: 'Password@123', role: 'office' },
  { name: 'Rohan Instructor', email: 'rohan@firstgear.in', password: 'Password@123', role: 'instructor' },
  { name: 'Meera Instructor', email: 'meera@firstgear.in', password: 'Password@123', role: 'instructor' },
  { name: 'Aarav Learner', email: 'aarav@firstgear.in', password: 'Password@123', role: 'learner' },
];

await mongoose.connect(process.env.MONGO_URI);

for (const data of SEED_USERS) {
  const existing = await User.findOne({ email: data.email });
  if (existing) {
    console.log(`Skipped (already exists): ${data.email} [${existing.role}]`);
    continue;
  }
  await User.create(data);
  console.log(`Created: ${data.email} [${data.role}]`);
}

await mongoose.disconnect();
console.log('User seed complete.');

import 'dotenv/config';
import mongoose from 'mongoose';
import app from './app.js';
import Vehicle from './models/Vehicle.js';
import Lesson from './models/Lesson.js';
import Slot from './models/Slot.js';
import Learner from './models/Learner.js';
import Block from './models/Block.js';
import Payment from './models/Payment.js';
import VehicleExpense from './models/VehicleExpense.js';

await mongoose.connect(process.env.MONGO_URI);
// Ensure unique/partial indexes match schemas before any transaction runs on Atlas
await Promise.all([
  Vehicle.init(),
  Lesson.init(),
  Learner.init(),
  Block.init(),
  Payment.init(),
  VehicleExpense.init(),
]);
await Slot.syncIndexes();

app.listen(process.env.PORT || 5000, () => console.log('Server running'));

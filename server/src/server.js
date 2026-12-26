import 'dotenv/config';
import mongoose from 'mongoose';
import app from './app.js';
import Vehicle from './models/Vehicle.js';
import Lesson from './models/Lesson.js';
import Slot from './models/Slot.js';
import Learner from './models/Learner.js';

await mongoose.connect(process.env.MONGO_URI);
// Ensure unique indexes exist before any transaction runs on Atlas
await Promise.all([Vehicle.init(), Lesson.init(), Slot.init(), Learner.init()]);

app.listen(process.env.PORT || 5000, () => console.log('Server running'));

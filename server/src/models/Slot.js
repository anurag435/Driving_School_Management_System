import mongoose from 'mongoose';

// One document per 15-minute block held by a booked lesson.
// Unique indexes guarantee neither an instructor nor a vehicle can be double-booked.
const slotSchema = new mongoose.Schema(
  {
    lesson: { type: mongoose.Schema.Types.ObjectId, ref: 'Lesson', required: true, index: true },
    instructor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    vehicle: { type: mongoose.Schema.Types.ObjectId, ref: 'Vehicle', required: true },
    startAt: { type: Date, required: true },
  },
  { timestamps: true }
);

slotSchema.index({ instructor: 1, startAt: 1 }, { unique: true });
slotSchema.index({ vehicle: 1, startAt: 1 }, { unique: true });

export default mongoose.model('Slot', slotSchema);

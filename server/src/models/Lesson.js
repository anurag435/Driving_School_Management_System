import mongoose from 'mongoose';

const lessonSchema = new mongoose.Schema(
  {
    learner: { type: mongoose.Schema.Types.ObjectId, ref: 'Learner', required: true, index: true },
    instructor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    vehicle: { type: mongoose.Schema.Types.ObjectId, ref: 'Vehicle', required: true, index: true },
    vehicleType: { type: String, required: true, enum: ['car', 'scooter'] },
    startAt: { type: Date, required: true, index: true },
    endAt: { type: Date, required: true },
    durationMinutes: { type: Number, required: true, enum: [30, 45] },
    status: {
      type: String,
      enum: ['booked', 'completed', 'cancelled'],
      default: 'booked',
      index: true,
    },
    cancelledAt: Date,
    countedOnCancel: { type: Boolean, default: false },
    notes: { type: String, trim: true },
  },
  { timestamps: true }
);

export default mongoose.model('Lesson', lessonSchema);

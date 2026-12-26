import mongoose from 'mongoose';

const skillsSchema = new mongoose.Schema(
  {
    steering: { type: Number, min: 1, max: 5 },
    clutch: { type: Number, min: 1, max: 5 },
    traffic: { type: Number, min: 1, max: 5 },
    parking: { type: Number, min: 1, max: 5 },
    signals: { type: Number, min: 1, max: 5 },
  },
  { _id: false }
);

const lessonSchema = new mongoose.Schema(
  {
    learner: { type: mongoose.Schema.Types.ObjectId, ref: 'Learner', required: true, index: true },
    instructor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    vehicle: { type: mongoose.Schema.Types.ObjectId, ref: 'Vehicle', required: true, index: true },
    vehicleType: { type: String, required: true, enum: ['car', 'scooter'] },
    startAt: { type: Date, required: true, index: true },
    endAt: { type: Date, required: true },
    durationMinutes: { type: Number, required: true, enum: [30, 45, 60] },
    isRefresher: { type: Boolean, default: false },
    status: {
      type: String,
      enum: ['booked', 'completed', 'cancelled'],
      default: 'booked',
      index: true,
    },
    cancelledAt: Date,
    countedOnCancel: { type: Boolean, default: false },
    reassignedFrom: { type: mongoose.Schema.Types.ObjectId, ref: 'Vehicle' },
    notes: { type: String, trim: true },
    progressNote: { type: String, trim: true },
    skills: { type: skillsSchema, default: undefined },
    ratedAt: Date,
  },
  { timestamps: true }
);

export default mongoose.model('Lesson', lessonSchema);

import mongoose from 'mongoose';

const blockSchema = new mongoose.Schema(
  {
    targetType: { type: String, required: true, enum: ['vehicle', 'instructor'] },
    vehicle: { type: mongoose.Schema.Types.ObjectId, ref: 'Vehicle', index: true },
    instructor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true },
    startAt: { type: Date, required: true, index: true },
    endAt: { type: Date, required: true },
    reason: { type: String, required: true, trim: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

export default mongoose.model('Block', blockSchema);

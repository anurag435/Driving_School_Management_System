import mongoose from 'mongoose';

const slotSchema = new mongoose.Schema(
  {
    lesson: { type: mongoose.Schema.Types.ObjectId, ref: 'Lesson', index: true },
    block: { type: mongoose.Schema.Types.ObjectId, ref: 'Block', index: true },
    instructor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', sparse: true },
    vehicle: { type: mongoose.Schema.Types.ObjectId, ref: 'Vehicle', sparse: true },
    startAt: { type: Date, required: true },
  },
  { timestamps: true }
);

slotSchema.index(
  { instructor: 1, startAt: 1 },
  { unique: true, partialFilterExpression: { instructor: { $type: 'objectId' } } }
);
slotSchema.index(
  { vehicle: 1, startAt: 1 },
  { unique: true, partialFilterExpression: { vehicle: { $type: 'objectId' } } }
);

export default mongoose.model('Slot', slotSchema);

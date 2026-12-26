import mongoose from 'mongoose';

const vehicleExpenseSchema = new mongoose.Schema(
  {
    vehicle: { type: mongoose.Schema.Types.ObjectId, ref: 'Vehicle', required: true, index: true },
    category: {
      type: String,
      enum: ['fuel', 'service', 'repair', 'insurance', 'other'],
      default: 'fuel',
    },
    amount: { type: Number, required: true, min: 1 },
    note: { type: String, trim: true },
    spentAt: { type: Date, default: Date.now, index: true },
    recordedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

export default mongoose.model('VehicleExpense', vehicleExpenseSchema);

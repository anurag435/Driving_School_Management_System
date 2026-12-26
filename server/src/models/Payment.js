import mongoose from 'mongoose';

const paymentSchema = new mongoose.Schema(
  {
    invoiceNo: { type: String, required: true, unique: true, index: true },
    learner: { type: mongoose.Schema.Types.ObjectId, ref: 'Learner', required: true, index: true },
    recordedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    totalAmount: { type: Number, required: true, min: 1 },
    baseAmount: { type: Number, required: true },
    gstRate: { type: Number, default: 18 },
    cgstAmount: { type: Number, required: true },
    sgstAmount: { type: Number, required: true },
    gstAmount: { type: Number, required: true },
    method: {
      type: String,
      enum: ['upi', 'cash', 'card', 'bank'],
      default: 'upi',
    },
    reference: { type: String, trim: true },
    note: { type: String, trim: true },
    paidAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

export default mongoose.model('Payment', paymentSchema);

import mongoose from 'mongoose';

const paymentSchema = new mongoose.Schema(
  {
    invoiceNo: { type: String, required: true, unique: true, index: true },
    learner: { type: mongoose.Schema.Types.ObjectId, ref: 'Learner', required: true, index: true },
    recordedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    category: {
      type: String,
      enum: ['course_fee', 'extra_lesson', 'licence_service', 'refresher'],
      default: 'course_fee',
    },
    totalAmount: { type: Number, required: true, min: 1 },
    govtFeeAmount: { type: Number, default: 0 }, // 0% GST pass-through fee shown apart
    schoolFeeAmount: { type: Number, default: 0 },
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
    gatewayOrderId: { type: String, trim: true },
    gatewayPaymentId: { type: String, trim: true },
    note: { type: String, trim: true },
    paidAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

export default mongoose.model('Payment', paymentSchema);

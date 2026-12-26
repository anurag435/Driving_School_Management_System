import mongoose from 'mongoose';

const learnerSchema = new mongoose.Schema(
  {
    enquiry: { type: mongoose.Schema.Types.ObjectId, ref: 'Enquiry', unique: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', unique: true, sparse: true },
    email: { type: String, lowercase: true, trim: true },
    name: String,
    phone: String,
    course: String,
    fee: Number,
    feePaid: { type: Boolean, default: false },
    lessonsTotal: Number,
    lessonsUsed: { type: Number, default: 0 },
    hasLearnerLicence: Boolean,
    mockTestPassed: { type: Boolean, default: false },
    permanentLicenceDate: Date,
    pickupAddress: String,
  },
  { timestamps: true }
);

export default mongoose.model('Learner', learnerSchema);

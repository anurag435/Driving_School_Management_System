import crypto from 'node:crypto';
import mongoose from 'mongoose';

const documentsSchema = new mongoose.Schema(
  {
    aadhaarSubmitted: { type: Boolean, default: false },
    ageProofSubmitted: { type: Boolean, default: false },
    llCopySubmitted: { type: Boolean, default: false },
    photosSubmitted: { type: Boolean, default: false },
    form1aSubmitted: { type: Boolean, default: false },
  },
  { _id: false }
);

const learnerSchema = new mongoose.Schema(
  {
    enquiry: { type: mongoose.Schema.Types.ObjectId, ref: 'Enquiry', unique: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', unique: true, sparse: true },
    email: { type: String, lowercase: true, trim: true },
    name: String,
    phone: String,
    course: String,
    fee: Number,
    govtFee: { type: Number, default: 0 },
    amountPaid: { type: Number, default: 0 },
    feePaid: { type: Boolean, default: false },
    lessonsTotal: Number,
    lessonsUsed: { type: Number, default: 0 },
    simulatorTotal: { type: Number, default: 0 },
    simulatorCompleted: { type: Number, default: 0 },
    theoryCompleted: { type: Boolean, default: false },
    hasLearnerLicence: Boolean,
    llIssuedDate: Date,
    prefersFemaleInstructor: { type: Boolean, default: false },
    mockTestPassed: { type: Boolean, default: false },
    mockTestScore: { type: Number, min: 0, max: 100 },
    mockTestDate: Date,
    mockTestRemarks: { type: String, trim: true },
    practiceTestScore: { type: Number, min: 0, max: 100 },
    practiceTestPassed: { type: Boolean, default: false },
    practiceTestAt: Date,
    rtoTestStatus: { type: String, enum: ['pending', 'passed', 'failed'], default: 'pending' },
    testDayVehicle: { type: mongoose.Schema.Types.ObjectId, ref: 'Vehicle' },
    passedOnFirstTry: { type: Boolean, default: false },
    reviewRating: { type: Number, min: 1, max: 5 },
    reviewText: { type: String, trim: true },
    permanentLicenceDate: Date,
    documents: { type: documentsSchema, default: () => ({}) },
    signature: String,
    signatureSignedAt: Date,
    parentShareToken: {
      type: String,
      unique: true,
      sparse: true,
      default: () => crypto.randomBytes(12).toString('hex'),
    },
    pickupAddress: String,
  },
  { timestamps: true }
);

export default mongoose.model('Learner', learnerSchema);

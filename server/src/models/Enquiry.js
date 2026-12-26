import mongoose from 'mongoose';

const enquirySchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    phone: { type: String, required: true, match: [/^\d{10}$/, 'Phone must be 10 digits'] },
    email: { type: String, lowercase: true, trim: true },
    source: { type: String, enum: ['call', 'walk-in', 'whatsapp'], default: 'call' },
    course: { type: String, required: true, enum: ['two-wheeler', 'car', 'car-licence', 'refresher'] },
    hasLearnerLicence: { type: Boolean, default: false },
    prefersFemaleInstructor: { type: Boolean, default: false },
    pickupAddress: { type: String, trim: true },
    trialAt: Date,
    status: { type: String, enum: ['new', 'trial', 'enrolled', 'lost'], default: 'new' },
  },
  { timestamps: true }
);

export default mongoose.model('Enquiry', enquirySchema);

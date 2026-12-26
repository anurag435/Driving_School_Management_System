import mongoose from 'mongoose';

const vehicleSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    type: { type: String, required: true, enum: ['car', 'scooter'] },
    registrationNo: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
    },
    transmission: {
      type: String,
      enum: ['manual', 'automatic'],
      default: function () {
        return this.type === 'scooter' ? 'automatic' : 'manual';
      },
    },
    active: { type: Boolean, default: true },
    insuranceExpiry: Date,
    serviceDueDate: Date,
    pucExpiry: Date,
    breakdownCount: { type: Number, default: 0 },
  },
  { timestamps: true }
);

export default mongoose.model('Vehicle', vehicleSchema);

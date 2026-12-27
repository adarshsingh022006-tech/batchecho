import mongoose from 'mongoose';

const pharmacyBatchSchema = new mongoose.Schema(
  {
    shelfLocation: { type: String, required: true, trim: true },
    batchNumber: { type: String, required: true, trim: true },
    normalizedBatch: { type: String, required: true, index: true },
    medicineName: { type: String, required: true, trim: true },
    manufacturer: { type: String, default: '', trim: true },
    expiryDate: { type: String, default: '', trim: true },
    lastCheckStatus: {
      type: String,
      enum: ['MATCH', 'NEAR_MATCH', 'NOT_LISTED', 'UNCHECKED'],
      default: 'UNCHECKED',
    },
    matchedAlertBatch: { type: String, default: '' },
    matchedAlertSource: { type: String, default: '' },
    matchedReason: { type: String, default: '' },
    lastCheckedDatasetVersion: { type: String, default: '' },
    lastCheckedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

export const PharmacyBatch = mongoose.model('PharmacyBatch', pharmacyBatchSchema);

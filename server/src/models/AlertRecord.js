import mongoose from 'mongoose';

const alertRecordSchema = new mongoose.Schema(
  {
    batchNumber: { type: String, required: true, trim: true },
    normalizedBatch: { type: String, required: true, index: true },
    medicineName: { type: String, required: true, trim: true },
    genericName: { type: String, default: '', trim: true },
    manufacturer: { type: String, default: '', trim: true },
    mfgDate: { type: String, default: '', trim: true },
    expiryDate: { type: String, default: '', trim: true },
    reasonForFailure: { type: String, default: '', trim: true },
    testingLab: { type: String, default: '', trim: true },
    alertMonth: { type: String, default: 'May 2025', trim: true },
    alertCategory: {
      type: String,
      enum: ['Central Lab', 'State Lab', 'Spurious', 'DEMO DATA'],
      default: 'Central Lab',
    },
    sourceDocument: { type: String, required: true, trim: true },
    sourceUrl: { type: String, default: '', trim: true },
    sourceReference: { type: String, default: '', trim: true },
    isDemoData: { type: Boolean, default: false },
    datasetVersion: { type: String, required: true, index: true },
    validationStatus: {
      type: String,
      enum: ['valid', 'incomplete'],
      default: 'valid',
    },
    missingFields: { type: [String], default: [] },
  },
  { timestamps: true }
);

alertRecordSchema.index({ normalizedBatch: 1, medicineName: 1 });

export const AlertRecord = mongoose.model('AlertRecord', alertRecordSchema);

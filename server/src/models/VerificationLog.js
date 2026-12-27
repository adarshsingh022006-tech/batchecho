import mongoose from 'mongoose';

const verificationLogSchema = new mongoose.Schema(
  {
    inputBatch: { type: String, required: true },
    inputMedicine: { type: String, default: '' },
    outcome: {
      type: String,
      enum: ['MATCH', 'NEAR_MATCH', 'NOT_LISTED'],
      required: true,
    },
    matchedBatch: { type: String, default: '' },
    datasetVersion: { type: String, default: '' },
    channel: { type: String, enum: ['manual', 'ocr', 'shelf-recheck'], default: 'manual' },
  },
  { timestamps: true }
);

export const VerificationLog = mongoose.model('VerificationLog', verificationLogSchema);

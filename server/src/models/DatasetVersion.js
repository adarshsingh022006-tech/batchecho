import mongoose from 'mongoose';

const datasetVersionSchema = new mongoose.Schema(
  {
    version: { type: String, required: true, unique: true },
    publishedAt: { type: Date, required: true, default: Date.now },
    recordCount: { type: Number, required: true, default: 0 },
    addedCount: { type: Number, default: 0 },
    sourceSummary: { type: String, required: true },
    changelog: { type: String, default: '' },
    importedBy: { type: String, default: 'system' },
    includesDemoData: { type: Boolean, default: false },
  },
  { timestamps: true }
);

export const DatasetVersion = mongoose.model('DatasetVersion', datasetVersionSchema);

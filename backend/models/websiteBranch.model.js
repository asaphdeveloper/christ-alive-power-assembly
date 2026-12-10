import mongoose from 'mongoose';

const websiteBranchSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 80 },
    location: { type: String, required: true, trim: true, maxlength: 60 },
    stateLabel: { type: String, required: true, trim: true, maxlength: 60 },
    description: { type: String, required: true, trim: true, maxlength: 320 },
    imageKey: { type: String, default: '', trim: true, maxlength: 180 },
    imageType: { type: String, enum: ['', 'image/jpeg', 'image/png', 'image/webp'], default: '' },
    imageSize: { type: Number, default: 0, min: 0 },
    imageUrl: { type: String, default: '', trim: true, maxlength: 500 },
  },
  { timestamps: true },
);

websiteBranchSchema.index({ createdAt: 1 });

export default mongoose.model('WebsiteBranch', websiteBranchSchema);

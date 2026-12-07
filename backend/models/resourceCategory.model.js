import mongoose from 'mongoose';

const resourceCategorySchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true, lowercase: true, trim: true },
    title: { type: String, required: true, trim: true, maxlength: 80 },
    description: { type: String, default: '', trim: true, maxlength: 240 },
    section: { type: String, required: true, trim: true, maxlength: 60 },
    day: { type: String, default: '', trim: true, maxlength: 40 },
    enabled: { type: Boolean, default: true, index: true },
  },
  { timestamps: true },
);

resourceCategorySchema.index({ enabled: 1, title: 1 });

const ResourceCategory = mongoose.model('ResourceCategory', resourceCategorySchema);
export default ResourceCategory;

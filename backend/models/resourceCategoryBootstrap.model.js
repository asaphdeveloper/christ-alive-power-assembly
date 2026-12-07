import mongoose from 'mongoose';

const resourceCategoryBootstrapSchema = new mongoose.Schema({
  key: { type: String, required: true, unique: true },
  initializedAt: { type: Date, default: Date.now },
});

const ResourceCategoryBootstrap = mongoose.model(
  'ResourceCategoryBootstrap',
  resourceCategoryBootstrapSchema,
);
export default ResourceCategoryBootstrap;

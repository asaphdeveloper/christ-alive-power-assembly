import mongoose from 'mongoose';

const programSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true, maxlength: 100 },
  description: { type: String, required: true, trim: true, maxlength: 500 },
  location: { type: String, required: true, trim: true, maxlength: 120 },
  startsAt: { type: Date, required: true },
  imageKey: { type: String, default: '', trim: true, maxlength: 180 },
  imageType: { type: String, enum: ['', 'image/jpeg', 'image/png', 'image/webp'], default: '' },
  imageSize: { type: Number, default: 0, min: 0 },
}, { timestamps: true });

const upcomingProgramsSchema = new mongoose.Schema({
  _id: { type: String, default: 'public' },
  programs: { type: [programSchema], default: [], validate: (items) => items.length <= 3 },
});

export default mongoose.model('UpcomingPrograms', upcomingProgramsSchema);

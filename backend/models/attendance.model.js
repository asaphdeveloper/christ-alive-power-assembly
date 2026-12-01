import mongoose from 'mongoose';

const attendanceSchema = new mongoose.Schema(
  {
    branch: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Branch',
      required: true,
      index: true,
    },
    serviceDate: {
      type: String,
      required: true,
      match: /^\d{4}-\d{2}-\d{2}$/,
    },
    serviceDay: {
      type: String,
      required: true,
      enum: ['Sunday', 'Monday', 'Wednesday', 'Friday'],
    },
    men: { type: Number, required: true, min: 0 },
    women: { type: Number, required: true, min: 0 },
    youth: { type: Number, required: true, min: 0 },
    children: { type: Number, required: true, min: 0 },
    total: { type: Number, required: true, min: 0 },
    submittedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Admin',
      required: true,
    },
    acknowledgedAt: { type: Date, default: null },
    acknowledgedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Admin',
      default: null,
    },
  },
  { timestamps: true },
);

attendanceSchema.index({ branch: 1, serviceDate: 1 }, { unique: true });

const Attendance = mongoose.model('Attendance', attendanceSchema);
export default Attendance;

import Admin from '../models/admin.model.js';
import Notification from '../models/notification.model.js';

async function createForAdmins(admins, details) {
  if (!admins.length) return;
  await Notification.insertMany(
    admins.map(({ _id }) => ({ recipient: _id, ...details })),
    { ordered: false },
  );
}

export async function notifyAttendanceSubmitted({ branch, service }) {
  const recipients = await Admin.find({
    role: { $in: ['general-overseer', 'head-of-media'] },
  }).select('_id').lean();
  await createForAdmins(recipients, {
    type: 'attendance-submitted',
    title: 'Attendance Report',
    message: `${branch} Just Sent ${service}'s Attendance.`,
    link: '/admin/attendance-reports',
  });
}

export async function notifyAttendanceAcknowledged({ branchId, service }) {
  const recipient = await Admin.findOne({
    role: 'branch-media-admin',
    branch: branchId,
  }).select('_id').lean();
  if (!recipient) return;
  await createForAdmins([recipient], {
    type: 'attendance-acknowledged',
    title: 'Attendance report acknowledged',
    message: `${service} attendance acknowledged.`,
    link: '/admin/branch-media-admin/attendance',
  });
}

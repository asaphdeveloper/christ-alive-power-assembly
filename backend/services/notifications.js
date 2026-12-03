import Admin from '../models/admin.model.js';
import Notification from '../models/notification.model.js';

async function createForAdmins(admins, details) {
  if (!admins.length) return;
  await Notification.insertMany(
    admins.map(({ _id }) => ({ recipient: _id, ...details })),
    { ordered: false },
  );
}

export async function notifyAttendanceSubmitted({ branch, service, date, total }) {
  const recipients = await Admin.find({
    role: { $in: ['general-overseer', 'headquater-media-admin'] },
  }).select('_id').lean();
  await createForAdmins(recipients, {
    type: 'attendance-submitted',
    title: 'New attendance report',
    message: `${branch} submitted ${service} attendance (${total.toLocaleString()} people) for ${date}.`,
    link: '/admin/attendance-reports',
  });
}

export async function notifyAttendanceAcknowledged({ branchId, branch, service, date }) {
  const recipient = await Admin.findOne({
    role: 'branch-media-admin',
    branch: branchId,
  }).select('_id').lean();
  if (!recipient) return;
  await createForAdmins([recipient], {
    type: 'attendance-acknowledged',
    title: 'Attendance report acknowledged',
    message: `${branch} ${service} attendance for ${date} has been acknowledged.`,
    link: '/admin/branch-media-admin/attendance',
  });
}

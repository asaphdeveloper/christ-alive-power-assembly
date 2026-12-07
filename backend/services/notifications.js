import Admin from '../models/admin.model.js';
import Notification from '../models/notification.model.js';

async function createForAdmins(admins, details) {
  if (!admins.length) return;
  await Notification.insertMany(
    admins.map(({ _id }) => ({ recipient: _id, ...details })),
    { ordered: false },
  );
}

async function createUniqueForAdmins(admins, details, eventKey) {
  await Promise.all(admins.map(async ({ _id }) => {
    const dedupeKey = `${eventKey}:${_id}`;
    try {
      await Notification.updateOne(
        { dedupeKey },
        { $setOnInsert: { recipient: _id, ...details, dedupeKey } },
        { upsert: true },
      );
    } catch (error) {
      if (error.code !== 11000) throw error;
    }
  }));
}

const churchLeadershipRoles = ['general-overseer', 'head-of-media'];

export async function notifyAttendanceOverdue({ branchId, branch, service, date }) {
  const recipients = await Admin.find({ role: { $in: churchLeadershipRoles } })
    .select('_id')
    .lean();
  await createUniqueForAdmins(recipients, {
    type: 'attendance-overdue',
    title: 'Attendance report overdue',
    message: `${branch}: ${service} attendance for ${date} is overdue.`,
    link: '/admin/attendance-reports',
  }, `attendance-overdue:${branchId}:${date}`);
}

export async function notifyAttendanceRecordSet({ recordId, branchId, branch, service, total }) {
  const [leaders, branchAdmin] = await Promise.all([
    Admin.find({ role: { $in: churchLeadershipRoles } }).select('_id').lean(),
    Admin.find({ role: 'branch-media-admin', branch: branchId }).select('_id').lean(),
  ]);
  await createUniqueForAdmins(leaders, {
    type: 'attendance-record',
    title: 'New attendance record',
    message: `Congratulations ${branch}! New ${service} record: ${total.toLocaleString()} people.`,
    link: '/admin/attendance-statistics',
  }, `attendance-record:${recordId}`);
  await createUniqueForAdmins(branchAdmin, {
    type: 'attendance-record',
    title: 'New attendance record',
    message: `Congratulations ${branch}! New ${service} record: ${total.toLocaleString()} people.`,
    link: '/admin/branch-media-admin/attendance-statistics',
  }, `attendance-record:${recordId}`);
}

export async function notifyResourcePublished({ name, category }) {
  const recipients = await Admin.find({ role: 'branch-media-admin' }).select('_id').lean();
  await createForAdmins(recipients, {
    type: 'resource-published',
    title: 'New church resource',
    message: `${name} is now available${category ? ` (${category})` : ''}.`,
    link: '/',
  });
}

export async function notifyHymnPublished({ hymnNumber }) {
  const recipients = await Admin.find({ role: 'branch-media-admin' }).select('_id').lean();
  await createForAdmins(recipients, {
    type: 'resource-published',
    title: 'New hymn lyrics',
    message: `Sunday hymn${hymnNumber ? ` No. ${hymnNumber}` : ''} has been published.`,
    link: '/',
  });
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

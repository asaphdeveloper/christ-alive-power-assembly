import Attendance from '../models/attendance.model.js';
import Branch from '../models/branch.model.js';
import {
  addDays,
  dateWeekday,
  getNigeriaDate,
  SERVICE_WEEKDAYS,
  startOfCurrentWeek,
} from './attendanceSchedule.js';
import { notifyAttendanceOverdue } from './notifications.js';

const SERVICE_DAYS = new Map(Object.entries(SERVICE_WEEKDAYS).map(([service, weekday]) => [weekday, service]));
const CHECK_INTERVAL_MS = 15 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

function getOverdueServiceDates(now) {
  const today = getNigeriaDate(now);
  const weekStart = startOfCurrentWeek(today);
  const dates = [];
  for (let offset = 0; offset < 7; offset += 1) {
    const date = addDays(weekStart, offset);
    if (date > today) continue;
    const service = SERVICE_DAYS.get(dateWeekday(date));
    if (!service) continue;

    // Service time is not stored; waiting until the end of the service date
    // guarantees at least 24 hours have passed before the reminder is sent.
    const serviceDateEnd = new Date(`${date}T23:59:59.999+01:00`);
    const deadline = new Date(serviceDateEnd.getTime() + DAY_MS);
    if (deadline <= now) dates.push({ date, service });
  }
  return dates;
}

export async function checkForOverdueAttendance() {
  const overdueDates = getOverdueServiceDates(new Date());
  if (!overdueDates.length) return;

  const branches = await Branch.find().select('_id name createdAt').lean();
  if (!branches.length) return;

  const dates = overdueDates.map(({ date }) => date);
  const records = await Attendance.find({
    branch: { $in: branches.map(({ _id }) => _id) },
    serviceDate: { $in: dates },
  }).select('branch serviceDate').lean();
  const submitted = new Set(records.map((record) => `${record.branch}:${record.serviceDate}`));

  for (const { date, service } of overdueDates) {
    for (const branch of branches) {
      if (getNigeriaDate(branch.createdAt) > date) continue;
      if (submitted.has(`${branch._id}:${date}`)) continue;
      await notifyAttendanceOverdue({
        branchId: String(branch._id),
        branch: branch.name,
        service,
        date,
      });
    }
  }
}

export function startAttendanceReminderScheduler() {
  let isRunning = false;
  const run = async () => {
    if (isRunning) return;
    isRunning = true;
    try {
      await checkForOverdueAttendance();
    } catch (error) {
      console.error('Could not check for overdue attendance:', error);
    } finally {
      isRunning = false;
    }
  };

  void run();
  const timer = setInterval(() => void run(), CHECK_INTERVAL_MS);
  timer.unref?.();
  return timer;
}

import Attendance from '../models/attendance.model.js';
import Branch from '../models/branch.model.js';
import AppError from '../utils/appError.js';
import {
  notifyAttendanceAcknowledged,
  notifyAttendanceRecordSet,
  notifyAttendanceSubmitted,
} from '../services/notifications.js';
import {
  addDays,
  dateWeekday,
  expectedDates,
  getNigeriaDate,
  SERVICE_DAYS,
  startOfCurrentWeek,
  SERVICE_WEEKDAYS,
} from '../services/attendanceSchedule.js';
const toReport = (record, branchName) => ({
  id: String(record._id),
  branchId: String(record.branch),
  branch: branchName,
  date: record.serviceDate,
  service: record.serviceDay,
  men: record.men,
  women: record.women,
  youth: record.youth,
  children: record.children,
  total: record.total,
  submittedBy: record.submittedBy?.username ?? 'Branch media admin',
  submittedAt: record.createdAt,
  acknowledgedAt: record.acknowledgedAt,
  status: record.acknowledgedAt ? 'Acknowledged' : 'Received',
});

export const getBranchAttendance = async (req, res, next) => {
  try {
    const records = await Attendance.find({ branch: req.admin.branch._id })
      .populate('submittedBy', 'username')
      .sort({ serviceDate: -1 });
    const branchName = req.admin.branch.name;
    res.status(200).json({
      status: 'success',
      results: records.length,
      data: { records: records.map((record) => toReport(record, branchName)) },
    });
  } catch (error) {
    next(error);
  }
};

const getAttendanceStatistics = async (branchFilter = {}) => {
  const [branches, records, allBranchesRecords] = await Promise.all([
    Branch.find(branchFilter).select('name').sort({ name: 1 }).lean(),
    Attendance.aggregate([
      ...(branchFilter._id ? [{ $match: { branch: branchFilter._id } }] : []),
      { $sort: { total: -1, serviceDate: 1 } },
      {
        $group: {
          _id: { branch: '$branch', service: '$serviceDay' },
          record: { $first: '$$ROOT' },
        },
      },
      {
        $project: {
          _id: 0,
          branchId: { $toString: '$_id.branch' },
          service: '$_id.service',
          date: '$record.serviceDate',
          men: '$record.men',
          women: '$record.women',
          youth: '$record.youth',
          children: '$record.children',
          total: '$record.total',
        },
      },
    ]),
    branchFilter._id
      ? Promise.resolve([])
      : Attendance.aggregate([
          {
            $group: {
              _id: { date: '$serviceDate', service: '$serviceDay' },
              men: { $sum: '$men' },
              women: { $sum: '$women' },
              youth: { $sum: '$youth' },
              children: { $sum: '$children' },
              total: { $sum: '$total' },
            },
          },
          { $sort: { total: -1, '_id.date': 1 } },
          {
            $group: {
              _id: '$_id.service',
              record: { $first: '$$ROOT' },
            },
          },
          {
            $project: {
              _id: 0,
              service: '$_id',
              date: '$record._id.date',
              men: '$record.men',
              women: '$record.women',
              youth: '$record.youth',
              children: '$record.children',
              total: '$record.total',
            },
          },
        ]),
  ]);

  return {
    branches: branches.map(({ _id, name }) => ({ id: String(_id), name })),
    records,
    allBranchesRecords,
  };
};

export const getAllAttendanceStatistics = async (req, res, next) => {
  try {
    const data = await getAttendanceStatistics();
    res.status(200).json({ status: 'success', data });
  } catch (error) {
    next(error);
  }
};

export const getBranchAttendanceStatistics = async (req, res, next) => {
  try {
    await req.admin.populate('branch', 'name');
    if (!req.admin.branch) {
      return next(new AppError('Your account is not assigned to a branch', 400));
    }
    const data = await getAttendanceStatistics({ _id: req.admin.branch._id });
    res.status(200).json({ status: 'success', data });
  } catch (error) {
    next(error);
  }
};

export const submitBranchAttendance = async (req, res, next) => {
  try {
    const { serviceDate, men, women, youth, children } = req.body;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(serviceDate ?? '')) {
      return next(new AppError('Choose a valid service date', 400));
    }
    const parsedServiceDate = new Date(`${serviceDate}T12:00:00.000Z`);
    if (Number.isNaN(parsedServiceDate.getTime()) || parsedServiceDate.toISOString().slice(0, 10) !== serviceDate) {
      return next(new AppError('Choose a valid service date', 400));
    }
    const serviceDay = SERVICE_DAYS.find((day) => SERVICE_WEEKDAYS[day] === dateWeekday(serviceDate));
    if (!serviceDay) {
      return next(new AppError('Choose Sunday, Monday, Wednesday or Friday', 400));
    }
    if (serviceDate > getNigeriaDate()) {
      return next(new AppError('A future service date cannot be submitted', 400));
    }
    const today = getNigeriaDate();
    const weekStart = startOfCurrentWeek(today);
    if (serviceDate < weekStart) {
      return next(new AppError('Attendance can only be submitted for services in the current Sunday-to-Saturday week', 400));
    }
    const nextWeekStart = addDays(weekStart, 7);
    const recordedThisWeek = await Attendance.countDocuments({
      branch: req.admin.branch._id,
      serviceDate: { $gte: weekStart, $lt: nextWeekStart },
    });
    if (recordedThisWeek >= SERVICE_DAYS.length) {
      return next(new AppError('All scheduled attendance reports for this week have already been recorded', 409));
    }
    const counts = { men, women, youth, children };
    for (const [group, value] of Object.entries(counts)) {
      if (!Number.isSafeInteger(value) || value < 0) {
        return next(new AppError(`Enter a valid non-negative whole number for ${group}`, 400));
      }
    }
    const total = men + women + youth + children;
    if (!Number.isSafeInteger(total)) {
      return next(new AppError('The attendance total is too large', 400));
    }
    const previousRecord = await Attendance.findOne({
      branch: req.admin.branch._id,
      serviceDay,
    })
      .sort({ total: -1, serviceDate: 1 })
      .select('total')
      .lean();
    const couldSetRecord = total > 0 && (!previousRecord || total > previousRecord.total);
    const record = await Attendance.create({
      branch: req.admin.branch._id,
      serviceDate,
      serviceDay,
      ...counts,
      total,
      submittedBy: req.admin._id,
    });
    await record.populate('submittedBy', 'username');
    if (couldSetRecord) {
      try {
        const currentRecord = await Attendance.findOne({
          branch: req.admin.branch._id,
          serviceDay,
        })
          .sort({ total: -1, serviceDate: 1 })
          .select('_id')
          .lean();
        if (String(currentRecord?._id) === String(record._id)) {
          await notifyAttendanceRecordSet({
            recordId: String(record._id),
            branchId: String(req.admin.branch._id),
            branch: req.admin.branch.name,
            service: record.serviceDay,
            total: record.total,
          });
        }
      } catch (notificationError) {
        console.error('Could not create attendance record notifications:', notificationError);
      }
    }
    try {
      await notifyAttendanceSubmitted({
        branch: req.admin.branch.name,
        service: record.serviceDay,
      });
    } catch (notificationError) {
      console.error('Could not create attendance submission notifications:', notificationError);
    }
    res.status(201).json({
      status: 'success',
      data: { record: toReport(record, req.admin.branch.name) },
    });
  } catch (error) {
    if (error.code === 11000) {
      return next(new AppError('Attendance has already been submitted for this branch and service date', 409));
    }
    if (error.name === 'ValidationError') {
      return next(new AppError(error.message, 400));
    }
    next(error);
  }
};

export const deleteBranchAttendance = async (req, res, next) => {
  try {
    const result = await Attendance.deleteMany({ branch: req.admin.branch });
    res.status(200).json({
      status: 'success',
      data: { deletedCount: result.deletedCount },
    });
  } catch (error) {
    next(error);
  }
};

export const getAttendanceReports = async (req, res, next) => {
  try {
    const today = getNigeriaDate();
    const dueServices = expectedDates(today);
    const weekStart = startOfCurrentWeek(today);
    const nextWeekStart = addDays(weekStart, 7);
    const periodStart = new Date(`${weekStart}T00:00:00.000+01:00`);
    const periodEnd = new Date(`${nextWeekStart}T00:00:00.000+01:00`);
    const branches = await Branch.find().select('name').sort({ name: 1 }).lean();
    const branchIds = branches.map((branch) => branch._id);
    const dates = dueServices.map(({ date }) => date);
    const records = branchIds.length
      ? await Attendance.find({
        branch: { $in: branchIds },
        $or: [
          { serviceDate: { $in: dates } },
          { createdAt: { $gte: periodStart, $lt: periodEnd } },
        ],
      })
        .populate('submittedBy', 'username')
        .sort({ serviceDate: -1, createdAt: -1 })
      : [];
    const branchNames = new Map(branches.map((branch) => [String(branch._id), branch.name]));
    const submittedKeys = new Set(records.map((record) => `${record.branch}:${record.serviceDate}`));
    const currentExpectedKeys = new Set(
      dueServices.flatMap(({ date }) => branches.map((branch) => `${branch._id}:${date}`)),
    );
    const reports = records.map((record) => ({
      ...toReport(record, branchNames.get(String(record.branch)) ?? 'Unknown branch'),
      isCurrentlyExpected: currentExpectedKeys.has(`${record.branch}:${record.serviceDate}`),
    }));
    for (const { date, serviceDay } of dueServices) {
      for (const branch of branches) {
        if (submittedKeys.has(`${branch._id}:${date}`)) continue;
        reports.push({
          id: `pending:${branch._id}:${date}`,
          branchId: String(branch._id),
          branch: branch.name,
          date,
          service: serviceDay,
          men: 0,
          women: 0,
          youth: 0,
          children: 0,
          total: 0,
          submittedBy: '',
          submittedAt: null,
          acknowledgedAt: null,
          status: 'Pending',
          isCurrentlyExpected: true,
        });
      }
    }
    reports.sort((first, second) => second.date.localeCompare(first.date) || first.branch.localeCompare(second.branch));
    res.status(200).json({
      status: 'success',
      results: reports.length,
      data: {
        reports,
        branches: branches.map(({ _id, name }) => ({ id: String(_id), name })),
        serviceDays: [...new Set(reports.map(({ service }) => service))],
        expectedCount: branches.length * dueServices.length,
        period: { start: weekStart, end: today },
      },
    });
  } catch (error) {
    next(error);
  }
};

export const acknowledgeAttendanceReport = async (req, res, next) => {
  try {
    let wasJustAcknowledged = true;
    let report = await Attendance.findOneAndUpdate(
      { _id: req.params.id, acknowledgedAt: null },
      { $set: { acknowledgedAt: new Date(), acknowledgedBy: req.admin._id } },
      { returnDocument: 'after' },
    ).populate('submittedBy', 'username');
    if (!report) {
      wasJustAcknowledged = false;
      report = await Attendance.findById(req.params.id).populate('submittedBy', 'username');
    }
    if (!report) return next(new AppError('Received attendance report not found', 404));
    const branch = await Branch.findById(report.branch).select('name').lean();
    if (!branch) return next(new AppError('Report branch not found', 404));
    if (wasJustAcknowledged) {
      try {
        await notifyAttendanceAcknowledged({
          branchId: report.branch,
          service: report.serviceDay,
        });
      } catch (notificationError) {
        console.error('Could not create attendance acknowledgment notification:', notificationError);
      }
    }
    res.status(200).json({ status: 'success', data: { report: toReport(report, branch.name) } });
  } catch (error) {
    if (error.name === 'CastError') return next(new AppError('Invalid attendance report ID', 400));
    next(error);
  }
};

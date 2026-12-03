import express from 'express';
import * as attendanceController from '../controllers/attendance.controller.js';
import * as authController from '../controllers/auth.controller.js';

export const router = express.Router();

router.use(authController.authenticate);

router.get(
  '/branch',
  authController.restrictTo('branch-media-admin'),
  async (req, res, next) => {
    try {
      await req.admin.populate('branch', 'name');
      next();
    } catch (error) {
      next(error);
    }
  },
  attendanceController.getBranchAttendance,
);
router.post(
  '/branch',
  authController.restrictTo('branch-media-admin'),
  async (req, res, next) => {
    try {
      await req.admin.populate('branch', 'name');
      next();
    } catch (error) {
      next(error);
    }
  },
  attendanceController.submitBranchAttendance,
);
router.delete(
  '/branch',
  authController.restrictTo('branch-media-admin'),
  attendanceController.deleteBranchAttendance,
);
router.get(
  '/statistics/branch',
  authController.restrictTo('branch-media-admin'),
  attendanceController.getBranchAttendanceStatistics,
);
router.get(
  '/statistics',
  authController.restrictTo('general-overseer', 'headquater-media-admin'),
  attendanceController.getAllAttendanceStatistics,
);
router.get(
  '/reports',
  authController.restrictTo('general-overseer', 'headquater-media-admin'),
  attendanceController.getAttendanceReports,
);
router.patch(
  '/reports/:id/acknowledge',
  authController.restrictTo('general-overseer', 'headquater-media-admin'),
  attendanceController.acknowledgeAttendanceReport,
);

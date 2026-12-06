import express from 'express';
import * as notificationController from '../controllers/notification.controller.js';
import * as authController from '../controllers/auth.controller.js';

export const router = express.Router();

router.use(authController.authenticate);
router.get('/', notificationController.getNotifications);
router.delete('/all', notificationController.deleteAllNotifications);
router.patch('/read-all', notificationController.markAllNotificationsRead);
router.patch('/:id/read', notificationController.markNotificationRead);

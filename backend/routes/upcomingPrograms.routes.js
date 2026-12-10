import express from 'express';
import * as authController from '../controllers/auth.controller.js';
import * as programsController from '../controllers/upcomingPrograms.controller.js';

export const router = express.Router();

router.get('/:id/image', programsController.getProgramImage);
router.get('/', programsController.listPublicPrograms);
router.use(authController.authenticate, programsController.requireProgramManager);
router.get('/manage', programsController.listManagedPrograms);
router.post('/manage', programsController.parseProgramImage, programsController.createProgram);
router.patch('/manage/:id', programsController.parseProgramImage, programsController.updateProgram);
router.delete('/manage/:id', programsController.deleteProgram);

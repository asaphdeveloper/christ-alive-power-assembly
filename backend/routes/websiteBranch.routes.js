import express from 'express';
import * as authController from '../controllers/auth.controller.js';
import * as websiteBranchController from '../controllers/websiteBranch.controller.js';

export const router = express.Router();

router.get('/:id/image', websiteBranchController.getWebsiteBranchImage);
router.get('/', websiteBranchController.listPublicWebsiteBranches);
router.use(authController.authenticate);
router.use(authController.restrictTo('head-of-media'));
router.post('/', websiteBranchController.parseWebsiteBranchImage, websiteBranchController.createWebsiteBranch);
router.patch('/:id', websiteBranchController.parseWebsiteBranchImage, websiteBranchController.updateWebsiteBranch);
router.delete('/:id', websiteBranchController.deleteWebsiteBranch);

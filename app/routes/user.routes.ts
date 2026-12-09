import { Router } from 'express';
import { updateMedicalId } from '@/controllers/user.controller.js';
import { protect } from '@/middlewares/auth.middleware.js';
import { requirePatient } from '@/middlewares/role.middleware.js';

const router = Router();

/**
 * @openapi
 * /api/users/medical-id:
 *   patch:
 *     tags: [Users]
 *     summary: Update Patient Emergency Medical ID info (Profile screen)
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/MedicalInfo'
 *     responses:
 *       200:
 *         description: Medical ID updated
 *       403:
 *         description: Patient role required
 */
router.patch('/medical-id', protect, requirePatient, updateMedicalId);

export default router;
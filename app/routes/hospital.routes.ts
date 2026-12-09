import { Router } from 'express';
import {
    getHospitals,
    getHospitalById,
    updateSettings,
} from '@/controllers/hospital.controller.js';
import { protect } from '@/middlewares/auth.middleware.js';
import { requireAssignedHospital } from '@/middlewares/role.middleware.js';

const router = Router();

/**
 * @openapi
 * /api/hospitals:
 *   get:
 *     tags: [Hospitals]
 *     summary: List hospitals with live wait times, congestion levels & optional GPS distance
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: lat
 *         schema:
 *           type: number
 *           example: 6.4541
 *       - in: query
 *         name: lng
 *         schema:
 *           type: number
 *           example: 3.3947
 *       - in: query
 *         name: sort
 *         schema:
 *           type: string
 *           enum: [wait, nearest]
 *           default: wait
 *       - in: query
 *         name: congestion
 *         schema:
 *           type: string
 *           enum: [low, moderate, busy]
 *       - in: query
 *         name: search
 *         schema:
 *           type: string
 *           example: St. Nicholas
 *     responses:
 *       200:
 *         description: List of hospitals with live queue counts and wait estimates
 */
router.get('/', protect, getHospitals);

/**
 * @openapi
 * /api/hospitals/{id}:
 *   get:
 *     tags: [Hospitals]
 *     summary: Get hospital details and per-department live queue breakdown
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *       - in: query
 *         name: lat
 *         schema:
 *           type: number
 *       - in: query
 *         name: lng
 *         schema:
 *           type: number
 *     responses:
 *       200:
 *         description: Hospital details with department wait times
 *       404:
 *         description: Hospital not found
 */
router.get('/:id', protect, getHospitalById);

/**
 * @openapi
 * /api/hospitals/{id}/settings:
 *   patch:
 *     tags: [Hospitals]
 *     summary: Update hospital queue capacity toggle & avg consultation mins (Staff only)
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               isAcceptingPatients:
 *                 type: boolean
 *                 example: true
 *               avgConsultationMins:
 *                 type: number
 *                 example: 15
 *     responses:
 *       200:
 *         description: Hospital configuration updated
 *       403:
 *         description: Unauthorized or wrong assigned hospital
 */
router.patch('/:id/settings', protect, requireAssignedHospital, updateSettings);

export default router;
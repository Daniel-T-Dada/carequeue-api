import { Router } from 'express';
import {
    joinQueue,
    getMyActive,
    getMyHistory,
    cancelQueue,
    getHospitalQueue,
    addWalkIn,
    callPatient,
    completePatient,
} from '@/controllers/queue.controller.js';
import { protect } from '@/middlewares/auth.middleware.js';
import {
    requirePatient,
    requireAssignedHospital,
} from '@/middlewares/role.middleware.js';
import { bookingLimiter } from '@/middlewares/rateLimit.middleware.js';

const router = Router();

/**
 * @openapi
 * /api/queues/join:
 *   post:
 *     tags: [Queues]
 *     summary: Join a hospital department queue (Patient Join Queue modal)
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [hospitalId, department]
 *             properties:
 *               hospitalId:
 *                 type: string
 *                 example: 67570b2c3d4e5f6a7b8c9d0e
 *               department:
 *                 type: string
 *                 example: Emergency / Triage
 *               urgency:
 *                 type: string
 *                 enum: [standard, urgent]
 *                 default: standard
 *               symptomNote:
 *                 type: string
 *                 example: High fever, ankle sprain
 *     responses:
 *       201:
 *         description: Queue pass generated
 *       409:
 *         description: Patient already has an active queue pass
 */
router.post('/join', protect, requirePatient, bookingLimiter, joinQueue);

/**
 * @openapi
 * /api/queues/my-active:
 *   get:
 *     tags: [Queues]
 *     summary: Get patient's active queue pass with live peopleAhead & wait estimate
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Active queue pass or null
 */
router.get('/my-active', protect, requirePatient, getMyActive);

/**
 * @openapi
 * /api/queues/my-history:
 *   get:
 *     tags: [Queues]
 *     summary: Get patient's past completed or cancelled hospital visits
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: List of past visits
 */
router.get('/my-history', protect, requirePatient, getMyHistory);

/**
 * @openapi
 * /api/queues/{id}/cancel:
 *   patch:
 *     tags: [Queues]
 *     summary: Cancel active queue pass ("Cancel / Go Another Time")
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Queue pass cancelled
 */
router.patch('/:id/cancel', protect, requirePatient, cancelQueue);

/**
 * @openapi
 * /api/queues/hospital/{hospitalId}:
 *   get:
 *     tags: [Queues]
 *     summary: Get front-desk live queue & stats for assigned hospital (Staff only)
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: hospitalId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Dashboard stats and sorted live patient queue
 *       403:
 *         description: Forbidden or unassigned hospital
 */
router.get('/hospital/:hospitalId', protect, requireAssignedHospital, getHospitalQueue);

/**
 * @openapi
 * /api/queues/walk-in:
 *   post:
 *     tags: [Queues]
 *     summary: Register a physical walk-in patient into live queue (Staff only)
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [patientName, department]
 *             properties:
 *               patientName:
 *                 type: string
 *                 example: Chinedu Obi
 *               department:
 *                 type: string
 *                 example: Emergency / Triage
 *               urgency:
 *                 type: string
 *                 enum: [standard, urgent]
 *                 default: standard
 *               symptomNote:
 *                 type: string
 *                 example: Walk-in consultation
 *     responses:
 *       201:
 *         description: Walk-in patient added to live queue
 */
router.post('/walk-in', protect, requireAssignedHospital, addWalkIn);

/**
 * @openapi
 * /api/queues/{id}/call:
 *   patch:
 *     tags: [Queues]
 *     summary: Call next patient into consultation (Staff "Call Next" button)
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Patient status updated to in_progress
 */
router.patch('/:id/call', protect, requireAssignedHospital, callPatient);

/**
 * @openapi
 * /api/queues/{id}/complete:
 *   patch:
 *     tags: [Queues]
 *     summary: Mark patient visit as completed (Staff "Mark Seen" button)
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Patient status updated to completed
 */
router.patch('/:id/complete', protect, requireAssignedHospital, completePatient);

export default router;
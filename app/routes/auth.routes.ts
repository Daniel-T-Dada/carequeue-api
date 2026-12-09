import { Router } from 'express';
import { signup, signin, assignHospital, getMe } from '@/controllers/auth.controller.js';
import { protect } from '@/middlewares/auth.middleware.js';
import { requireStaff } from '@/middlewares/role.middleware.js';
import { authLimiter } from '@/middlewares/rateLimit.middleware.js';

const router = Router();

/**
 * @openapi
 * /api/auth/signup:
 *   post:
 *     tags: [Auth]
 *     summary: Register a new Patient or Hospital Staff account
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [fullName, email, phone, password]
 *             properties:
 *               fullName:
 *                 type: string
 *                 example: Maya Lin
 *               email:
 *                 type: string
 *                 example: maya@example.com
 *               phone:
 *                 type: string
 *                 example: +234 801 234 5678
 *               password:
 *                 type: string
 *                 example: password123
 *               role:
 *                 type: string
 *                 enum: [patient, staff]
 *                 default: patient
 *     responses:
 *       201:
 *         description: Account created successfully
 *       409:
 *         description: Email already exists
 */
router.post('/signup', authLimiter, signup);

/**
 * @openapi
 * /api/auth/signin:
 *   post:
 *     tags: [Auth]
 *     summary: Sign in with email and password
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [email, password]
 *             properties:
 *               email:
 *                 type: string
 *                 example: maya@example.com
 *               password:
 *                 type: string
 *                 example: password123
 *     responses:
 *       200:
 *         description: Authenticated successfully
 *       401:
 *         description: Invalid credentials
 */
router.post('/signin', authLimiter, signin);

/**
 * @openapi
 * /api/auth/assign-hospital:
 *   patch:
 *     tags: [Auth]
 *     summary: Assign a hospital to a Hospital Staff account (Select Your Hospital screen)
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [hospitalId]
 *             properties:
 *               hospitalId:
 *                 type: string
 *                 example: 67570b2c3d4e5f6a7b8c9d0e
 *     responses:
 *       200:
 *         description: Hospital assigned to staff profile
 *       403:
 *         description: Staff role required
 */
router.patch('/assign-hospital', protect, requireStaff, assignHospital);

/**
 * @openapi
 * /api/auth/me:
 *   get:
 *     tags: [Auth]
 *     summary: Get currently authenticated user profile
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Current user profile
 *       401:
 *         description: Unauthorized
 */
router.get('/me', protect, getMe);

export default router;
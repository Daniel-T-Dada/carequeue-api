import { Router } from 'express';
import authRoutes from '@/routes/auth.routes.js';
import userRoutes from '@/routes/user.routes.js';
import hospitalRoutes from '@/routes/hospital.routes.js';
import queueRoutes from '@/routes/queue.routes.js';

const router = Router();

router.use('/auth', authRoutes);
router.use('/users', userRoutes);
router.use('/hospitals', hospitalRoutes);
router.use('/queues', queueRoutes);

export default router;
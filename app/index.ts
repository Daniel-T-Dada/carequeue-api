import http from 'node:http';
import express, { Request, Response } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { env } from '@/config/env.js';
import { connectDB } from '@/config/db.js';
import { initSocket } from '@/config/socket.js';
import { setupSwagger } from '@/config/swagger.js';
import { errorHandler, notFoundHandler } from '@/middlewares/error.middleware.js';

import apiRoutes from '@/routes/index.js';

const app = express();
const httpServer = http.createServer(app);


// Initialize Socket.io
initSocket(httpServer);

// Global Middlewares
app.use(helmet());
app.use(cors({ origin: '*' }));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
if (env.NODE_ENV === 'development') {
    app.use(morgan('dev'));
}

// Swagger API Documentation
setupSwagger(app);

/**
 * @openapi
 * /api/health:
 *   get:
 *     tags: [Health]
 *     summary: Check if CareQueue API is running
 *     responses:
 *       200:
 *         description: API is healthy
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: string
 *                   example: CareQueue API is running
 *                 timestamp:
 *                   type: string
 *                   format: date-time
 */
app.get('/api/health', (_req: Request, res: Response) => {
    res.status(200).json({
        success: true,
        message: 'CareQueue API is running',
        timestamp: new Date().toISOString(),
    });
});

// API Routes
app.use('/api', apiRoutes);

// 404 & Global Error Handlers
app.use(notFoundHandler);
app.use(errorHandler);

const startServer = async (): Promise<void> => {
    await connectDB();
    httpServer.listen(env.PORT, () => {
        console.log(`CareQueue server listening on http://localhost:${env.PORT}`);
        console.log(`Swagger docs available at http://localhost:${env.PORT}/api/docs`);
    });
};

startServer();
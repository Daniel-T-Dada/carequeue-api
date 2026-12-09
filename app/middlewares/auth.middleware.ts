import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '@/config/env.js';
import { User } from '@/models/user.model.js';
import { ApiError } from '@/utils/ApiError.js';
import { asyncHandler } from '@/utils/asyncHandler.js';

interface JwtPayload {
    id: string;
}

export const protect = asyncHandler(
    async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
        const authHeader = req.headers.authorization;

        if (!authHeader || !authHeader.startsWith('Bearer ')) {
            throw new ApiError(401, 'Not authorized. Missing Bearer token.');
        }

        const token = authHeader.split(' ')[1];

        let decoded: JwtPayload;
        try {
            decoded = jwt.verify(token, env.JWT_SECRET) as JwtPayload;
        } catch {
            throw new ApiError(401, 'Invalid or expired token.');
        }

        const user = await User.findById(decoded.id).select('role hospitalId');
        if (!user) {
            throw new ApiError(401, 'User belonging to this token no longer exists.');
        }

        req.user = {
            id: user._id.toString(),
            role: user.role,
            hospitalId: user.hospitalId ? user.hospitalId.toString() : null,
        };

        next();
    }
);
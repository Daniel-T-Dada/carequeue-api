

import { Request, Response, NextFunction } from 'express';
import mongoose from 'mongoose';
import { ApiError } from '@/utils/ApiError.js';
import { env } from '@/config/env.js';

export const notFoundHandler = (req: Request, _res: Response, next: NextFunction): void => {
    next(new ApiError(404, `Route not found: ${req.method} ${req.originalUrl}`));
};

export const errorHandler = (
    err: Error | ApiError,
    _req: Request,
    res: Response,
    _next: NextFunction
): void => {
    let statusCode = 500;
    let message = 'Internal server error';

    if (err instanceof ApiError) {
        statusCode = err.statusCode;
        message = err.message;
    } else if (err instanceof mongoose.Error.CastError) {
        statusCode = 400;
        message = `Invalid ${err.path}: ${err.value}`;
    } else if (err instanceof mongoose.Error.ValidationError) {
        statusCode = 400;
        message = Object.values(err.errors)
            .map((item) => item.message)
            .join(', ');
    } else if ((err as { code?: number }).code === 11000) {
        statusCode = 409;
        const duplicateField = Object.keys(
            (err as { keyValue?: Record<string, unknown> }).keyValue || {}
        )[0];
        message = duplicateField
            ? `${duplicateField} already exists`
            : 'Duplicate record already exists';
    } else if (err.message) {
        message = err.message;
    }

    if (env.NODE_ENV === 'development' && statusCode === 500) {
        console.error(err);
    }

    res.status(statusCode).json({
        success: false,
        message,
    });
};
import { Request, Response, NextFunction } from 'express';
import { UserRole } from '@/models/user.model.js';
import { ApiError } from '@/utils/ApiError.js';

export const authorizeRoles = (...allowedRoles: UserRole[]) => {
    return (req: Request, _res: Response, next: NextFunction): void => {
        if (!req.user) {
            return next(new ApiError(401, 'Authentication required.'));
        }

        if (!allowedRoles.includes(req.user.role)) {
            return next(
                new ApiError(403, `Access denied. Required role: ${allowedRoles.join(' or ')}.`)
            );
        }

        next();
    };
};

export const requirePatient = authorizeRoles('patient');
export const requireStaff = authorizeRoles('staff');

export const requireAssignedHospital = (
    req: Request,
    _res: Response,
    next: NextFunction
): void => {
    if (!req.user || req.user.role !== 'staff') {
        return next(new ApiError(403, 'Access denied. Hospital staff role required.'));
    }

    if (!req.user.hospitalId) {
        return next(
            new ApiError(403, 'No hospital assigned. Please complete hospital selection first.')
        );
    }

    // If route specifies :hospitalId or :id for hospital settings/queue, verify ownership
    const targetHospitalId = req.params.hospitalId || req.params.id;
    if (targetHospitalId && req.baseUrl.includes('hospitals') && targetHospitalId !== req.user.hospitalId) {
        return next(new ApiError(403, 'You are not authorized to manage another hospital.'));
    }

    if (req.params.hospitalId && req.params.hospitalId !== req.user.hospitalId) {
        return next(new ApiError(403, 'You are not authorized to access another hospital queue.'));
    }

    next();
};
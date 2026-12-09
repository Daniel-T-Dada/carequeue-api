import { Request, Response } from 'express';
import { asyncHandler } from '@/utils/asyncHandler.js';
import {
    signupUser,
    signinUser,
    assignStaffHospital,
    getCurrentUser,
} from '@/services/auth.service.js';

export const signup = asyncHandler(async (req: Request, res: Response) => {
    const { fullName, email, phone, password, role } = req.body;
    const result = await signupUser({ fullName, email, phone, password, role });

    res.status(201).json({
        success: true,
        data: result,
    });
});

export const signin = asyncHandler(async (req: Request, res: Response) => {
    const { email, password } = req.body;
    const result = await signinUser({ email, password });

    res.status(200).json({
        success: true,
        data: result,
    });
});

export const assignHospital = asyncHandler(async (req: Request, res: Response) => {
    const { hospitalId } = req.body;
    const user = await assignStaffHospital(req.user!.id, hospitalId);

    res.status(200).json({
        success: true,
        data: { user },
    });
});

export const getMe = asyncHandler(async (req: Request, res: Response) => {
    const user = await getCurrentUser(req.user!.id);

    res.status(200).json({
        success: true,
        data: { user },
    });
});
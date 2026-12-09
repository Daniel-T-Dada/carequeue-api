import { Request, Response } from 'express';
import { asyncHandler } from '@/utils/asyncHandler.js';
import { updatePatientMedicalId } from '@/services/user.service.js';

export const updateMedicalId = asyncHandler(async (req: Request, res: Response) => {
    const { bloodGroup, allergies, emergencyContact } = req.body;
    const user = await updatePatientMedicalId(req.user!.id, {
        bloodGroup,
        allergies,
        emergencyContact,
    });

    res.status(200).json({
        success: true,
        data: { user },
    });
});
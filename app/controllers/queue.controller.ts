import { Request, Response } from 'express';
import { asyncHandler } from '@/utils/asyncHandler.js';
import {
    joinHospitalQueue,
    getPatientActivePass,
    getPatientQueueHistory,
    cancelPatientQueuePass,
    getHospitalFrontDeskQueue,
    registerWalkInPatient,
    callNextPatient,
    markPatientSeen,
} from '@/services/queue.service.js';

export const joinQueue = asyncHandler(async (req: Request, res: Response) => {
    const { hospitalId, department, urgency, symptomNote } = req.body;
    const pass = await joinHospitalQueue({
        patientId: req.user!.id,
        hospitalId,
        department,
        urgency,
        symptomNote,
    });

    res.status(201).json({
        success: true,
        data: { pass },
    });
});

export const getMyActive = asyncHandler(async (req: Request, res: Response) => {
    const pass = await getPatientActivePass(req.user!.id);

    res.status(200).json({
        success: true,
        data: { pass },
    });
});

export const getMyHistory = asyncHandler(async (req: Request, res: Response) => {
    const history = await getPatientQueueHistory(req.user!.id);

    res.status(200).json({
        success: true,
        data: { history },
    });
});

export const cancelQueue = asyncHandler(async (req: Request, res: Response) => {
    const entry = await cancelPatientQueuePass(String(req.params.id), req.user!.id);

    res.status(200).json({
        success: true,
        data: { entry },
    });
});

export const getHospitalQueue = asyncHandler(async (req: Request, res: Response) => {
    const result = await getHospitalFrontDeskQueue(String(req.params.hospitalId));

    res.status(200).json({
        success: true,
        data: result,
    });
});

export const addWalkIn = asyncHandler(async (req: Request, res: Response) => {
    const { patientName, department, urgency, symptomNote } = req.body;
    const entry = await registerWalkInPatient({
        hospitalId: req.user!.hospitalId!,
        patientName,
        department,
        urgency,
        symptomNote,
    });

    res.status(201).json({
        success: true,
        data: { entry },
    });
});

export const callPatient = asyncHandler(async (req: Request, res: Response) => {
    const entry = await callNextPatient(String(req.params.id), req.user!.hospitalId!);

    res.status(200).json({
        success: true,
        data: { entry },
    });
});

export const completePatient = asyncHandler(async (req: Request, res: Response) => {
    const entry = await markPatientSeen(String(req.params.id), req.user!.hospitalId!);

    res.status(200).json({
        success: true,
        data: { entry },
    });
});
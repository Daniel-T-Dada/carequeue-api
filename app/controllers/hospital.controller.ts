import { Request, Response } from 'express';
import { asyncHandler } from '@/utils/asyncHandler.js';
import {
    getHospitalsWithLiveWait,
    getHospitalDetailsById,
    updateHospitalConfiguration,
    CongestionLevel,
} from '@/services/hospital.service.js';

export const getHospitals = asyncHandler(async (req: Request, res: Response) => {
    const lat = req.query.lat ? Number(req.query.lat) : undefined;
    const lng = req.query.lng ? Number(req.query.lng) : undefined;
    const sort = req.query.sort === 'nearest' ? 'nearest' : 'wait';
    const search = typeof req.query.search === 'string' ? req.query.search : undefined;
    const congestion = typeof req.query.congestion === 'string'
        ? (req.query.congestion as CongestionLevel)
        : undefined;

    const hospitals = await getHospitalsWithLiveWait({
        lat,
        lng,
        sort,
        search,
        congestion,
    });

    res.status(200).json({
        success: true,
        data: { hospitals },
    });
});

export const getHospitalById = asyncHandler(async (req: Request, res: Response) => {
    const lat = req.query.lat ? Number(req.query.lat) : undefined;
    const lng = req.query.lng ? Number(req.query.lng) : undefined;

    const hospital = await getHospitalDetailsById(String(req.params.id), lat, lng);

    res.status(200).json({
        success: true,
        data: { hospital },
    });
});

export const updateSettings = asyncHandler(async (req: Request, res: Response) => {
    const { isAcceptingPatients, avgConsultationMins } = req.body;
    const hospital = await updateHospitalConfiguration(String(req.params.id), {
        isAcceptingPatients,
        avgConsultationMins,
    });

    res.status(200).json({
        success: true,
        data: { hospital },
    });
});
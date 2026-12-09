import mongoose from 'mongoose';
import { Hospital, IHospital } from '@/models/hospital.model.js';
import { QueueEntry } from '@/models/queue.model.js';
import { ApiError } from '@/utils/ApiError.js';
import { emitHospitalUpdate } from '@/config/socket.js';
import {
    ensureFallbackHospitals,
    syncHospitalsFromOverpass,
} from '@/services/overpass.service.js';

export type CongestionLevel = 'low' | 'moderate' | 'busy';

export interface HospitalWithWait {
    _id: string;
    name: string;
    address: string;
    city: string;
    location: {
        type: 'Point';
        coordinates: [number, number];
    };
    departments: string[];
    avgConsultationMins: number;
    isAcceptingPatients: boolean;
    waitingCount: number;
    estimatedWaitMins: number;
    congestionLevel: CongestionLevel;
    distanceKm: number | null;
}

export interface DepartmentQueueSummary {
    department: string;
    waitingCount: number;
    estimatedWaitMins: number;
    congestionLevel: CongestionLevel;
}

export interface HospitalDetail extends HospitalWithWait {
    departmentQueues: DepartmentQueueSummary[];
}

interface HospitalQueryFilters {
    lat?: number;
    lng?: number;
    sort?: 'wait' | 'nearest';
    search?: string;
    congestion?: CongestionLevel;
}

const getCongestionLevel = (estimatedWaitMins: number): CongestionLevel => {
    if (estimatedWaitMins < 20) return 'low';
    if (estimatedWaitMins < 60) return 'moderate';
    return 'busy';
};

const calculateDistanceKm = (
    lat1: number,
    lng1: number,
    lat2: number,
    lng2: number
): number => {
    const toRad = (deg: number) => (deg * Math.PI) / 180;
    const R = 6371;
    const dLat = toRad(lat2 - lat1);
    const dLng = toRad(lng2 - lng1);
    const a =
        Math.sin(dLat / 2) ** 2 +
        Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return Number((R * c).toFixed(1));
};

export const getHospitalsWithLiveWait = async (
    filters: HospitalQueryFilters
): Promise<HospitalWithWait[]> => {
    const { lat, lng, sort = 'wait', search, congestion } = filters;

    // Ensure baseline hospitals exist if DB is empty
    const totalCount = await Hospital.estimatedDocumentCount();
    if (totalCount === 0) {
        await ensureFallbackHospitals();
    }

    // If user sends GPS coordinates, check nearby hospitals & sync from Overpass if sparse
    if (typeof lat === 'number' && typeof lng === 'number' && !Number.isNaN(lat) && !Number.isNaN(lng)) {
        const nearbyExisting = await Hospital.countDocuments({
            location: {
                $geoWithin: {
                    $centerSphere: [[lng, lat], 10 / 6371], // 10km radius
                },
            },
        });

        if (nearbyExisting < 5 && !search) {
            await syncHospitalsFromOverpass(lat, lng, 8000);
        }
    }

    const query: Record<string, unknown> = {};
    if (search && search.trim()) {
        const regex = new RegExp(search.trim(), 'i');
        query.$or = [{ name: regex }, { address: regex }, { departments: regex }];
    }

    const hospitals = await Hospital.find(query).lean<IHospital[]>();
    const hospitalIds = hospitals.map((h) => h._id);

    // Single aggregation to get active waiting counts for all matching hospitals
    const waitingAgg = await QueueEntry.aggregate<{ _id: mongoose.Types.ObjectId; count: number }>([
        {
            $match: {
                hospitalId: { $in: hospitalIds },
                status: 'waiting',
            },
        },
        {
            $group: {
                _id: '$hospitalId',
                count: { $sum: 1 },
            },
        },
    ]);

    const waitingMap = new Map<string, number>(
        waitingAgg.map((row) => [row._id.toString(), row.count])
    );

    let enriched: HospitalWithWait[] = hospitals.map((hospital) => {
        const waitingCount = waitingMap.get(hospital._id.toString()) || 0;
        const estimatedWaitMins = waitingCount * hospital.avgConsultationMins;
        const congestionLevel = getCongestionLevel(estimatedWaitMins);

        const [hospLng, hospLat] = hospital.location.coordinates;
        const distanceKm =
            typeof lat === 'number' && typeof lng === 'number' && !Number.isNaN(lat) && !Number.isNaN(lng)
                ? calculateDistanceKm(lat, lng, hospLat, hospLng)
                : null;

        return {
            _id: hospital._id.toString(),
            name: hospital.name,
            address: hospital.address,
            city: hospital.city,
            location: hospital.location,
            departments: hospital.departments,
            avgConsultationMins: hospital.avgConsultationMins,
            isAcceptingPatients: hospital.isAcceptingPatients,
            waitingCount,
            estimatedWaitMins,
            congestionLevel,
            distanceKm,
        };
    });

    if (congestion && ['low', 'moderate', 'busy'].includes(congestion)) {
        enriched = enriched.filter((item) => item.congestionLevel === congestion);
    }

    enriched.sort((a, b) => {
        // Keep accepting hospitals ahead of full/paused hospitals
        if (a.isAcceptingPatients !== b.isAcceptingPatients) {
            return a.isAcceptingPatients ? -1 : 1;
        }

        if (sort === 'nearest' && a.distanceKm !== null && b.distanceKm !== null) {
            return a.distanceKm - b.distanceKm;
        }

        return a.estimatedWaitMins - b.estimatedWaitMins;
    });

    return enriched;
};

export const getHospitalDetailsById = async (
    hospitalId: string,
    lat?: number,
    lng?: number
): Promise<HospitalDetail> => {
    const hospital = await Hospital.findById(hospitalId).lean<IHospital | null>();
    if (!hospital) {
        throw new ApiError(404, 'Hospital not found.');
    }

    const deptAgg = await QueueEntry.aggregate<{ _id: string; count: number }>([
        {
            $match: {
                hospitalId: hospital._id,
                status: 'waiting',
            },
        },
        {
            $group: {
                _id: '$department',
                count: { $sum: 1 },
            },
        },
    ]);

    const deptCountMap = new Map<string, number>(
        deptAgg.map((row) => [row._id, row.count])
    );

    let totalWaiting = 0;
    const departmentQueues: DepartmentQueueSummary[] = hospital.departments.map((dept) => {
        const waitingCount = deptCountMap.get(dept) || 0;
        totalWaiting += waitingCount;
        const estimatedWaitMins = waitingCount * hospital.avgConsultationMins;

        return {
            department: dept,
            waitingCount,
            estimatedWaitMins,
            congestionLevel: getCongestionLevel(estimatedWaitMins),
        };
    });

    const estimatedWaitMins = totalWaiting * hospital.avgConsultationMins;
    const [hospLng, hospLat] = hospital.location.coordinates;
    const distanceKm =
        typeof lat === 'number' && typeof lng === 'number' && !Number.isNaN(lat) && !Number.isNaN(lng)
            ? calculateDistanceKm(lat, lng, hospLat, hospLng)
            : null;

    return {
        _id: hospital._id.toString(),
        name: hospital.name,
        address: hospital.address,
        city: hospital.city,
        location: hospital.location,
        departments: hospital.departments,
        avgConsultationMins: hospital.avgConsultationMins,
        isAcceptingPatients: hospital.isAcceptingPatients,
        waitingCount: totalWaiting,
        estimatedWaitMins,
        congestionLevel: getCongestionLevel(estimatedWaitMins),
        distanceKm,
        departmentQueues,
    };
};

export const updateHospitalConfiguration = async (
    hospitalId: string,
    payload: { isAcceptingPatients?: boolean; avgConsultationMins?: number }
): Promise<IHospital> => {
    const updates: Partial<IHospital> = {};

    if (typeof payload.isAcceptingPatients === 'boolean') {
        updates.isAcceptingPatients = payload.isAcceptingPatients;
    }

    if (typeof payload.avgConsultationMins === 'number') {
        if (payload.avgConsultationMins < 1 || payload.avgConsultationMins > 180) {
            throw new ApiError(400, 'Average consultation time must be between 1 and 180 minutes.');
        }
        updates.avgConsultationMins = payload.avgConsultationMins;
    }

    const hospital = await Hospital.findByIdAndUpdate(
        hospitalId,
        { $set: updates },
        { new: true, runValidators: true }
    );

    if (!hospital) {
        throw new ApiError(404, 'Hospital not found.');
    }

    emitHospitalUpdate(hospitalId, 'hospital:updated', {
        isAcceptingPatients: hospital.isAcceptingPatients,
        avgConsultationMins: hospital.avgConsultationMins,
    });

    return hospital;
};
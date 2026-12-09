import mongoose from 'mongoose';
import { Hospital, IHospital } from '@/models/hospital.model.js';
import { User } from '@/models/user.model.js';
import {
    QueueEntry,
    IQueueEntry,
    QueueUrgency,
} from '@/models/queue.model.js';
import { ApiError } from '@/utils/ApiError.js';
import { emitHospitalUpdate } from '@/config/socket.js';

interface JoinQueueInput {
    patientId: string;
    hospitalId: string;
    department: string;
    urgency?: QueueUrgency;
    symptomNote?: string;
}

interface WalkInInput {
    hospitalId: string;
    patientName: string;
    department: string;
    urgency?: QueueUrgency;
    symptomNote?: string;
}

export interface ActiveQueuePass {
    _id: string;
    ticketNumber: string;
    hospital: {
        _id: string;
        name: string;
        address: string;
        avgConsultationMins: number;
        location: {
            type: 'Point';
            coordinates: [number, number];
        };
    };
    patientName: string;
    department: string;
    urgency: QueueUrgency;
    symptomNote: string;
    status: 'waiting' | 'in_progress';
    peopleAhead: number;
    estimatedWaitMins: number;
    createdAt: Date;
    calledAt: Date | null;
}

export interface StaffDashboardStats {
    waitingCount: number;
    inProgressCount: number;
    servedToday: number;
    avgWaitMins: number;
    isAcceptingPatients: boolean;
    avgConsultationMins: number;
}

const formatTicketNumber = (seq: number): string => {
    return `A-${String(seq).padStart(2, '0')}`;
};

const countPeopleAhead = async (entry: IQueueEntry): Promise<number> => {
    if (entry.status !== 'waiting') {
        return 0;
    }

    if (entry.urgency === 'urgent') {
        return QueueEntry.countDocuments({
            hospitalId: entry.hospitalId,
            department: entry.department,
            status: 'waiting',
            urgency: 'urgent',
            createdAt: { $lt: entry.createdAt },
        });
    }

    return QueueEntry.countDocuments({
        hospitalId: entry.hospitalId,
        department: entry.department,
        status: 'waiting',
        $or: [
            { urgency: 'urgent' },
            { urgency: 'standard', createdAt: { $lt: entry.createdAt } },
        ],
    });
};

const getNextTicketForHospital = async (hospitalId: string): Promise<{
    hospital: IHospital;
    ticketNumber: string;
}> => {
    const hospital = await Hospital.findByIdAndUpdate(
        hospitalId,
        { $inc: { dailyTicketSeq: 1 } },
        { new: true }
    );

    if (!hospital) {
        throw new ApiError(404, 'Hospital not found.');
    }

    return {
        hospital,
        ticketNumber: formatTicketNumber(hospital.dailyTicketSeq),
    };
};

// ==========================================
// PATIENT OPERATIONS
// ==========================================

export const joinHospitalQueue = async (
    input: JoinQueueInput
): Promise<ActiveQueuePass> => {
    const {
        patientId,
        hospitalId,
        department,
        urgency = 'standard',
        symptomNote = '',
    } = input;

    if (!hospitalId || !department) {
        throw new ApiError(400, 'hospitalId and department are required.');
    }

    if (!['standard', 'urgent'].includes(urgency)) {
        throw new ApiError(400, 'Urgency must be either standard or urgent.');
    }

    const [patient, existingActive, targetHospital] = await Promise.all([
        User.findById(patientId),
        QueueEntry.findOne({
            patientId,
            status: { $in: ['waiting', 'in_progress'] },
        }),
        Hospital.findById(hospitalId),
    ]);

    if (!patient) {
        throw new ApiError(404, 'Patient profile not found.');
    }

    if (existingActive) {
        throw new ApiError(
            409,
            `You already have an active queue pass (${existingActive.ticketNumber}). Cancel or complete it before joining another queue.`
        );
    }

    if (!targetHospital) {
        throw new ApiError(404, 'Hospital not found.');
    }

    if (!targetHospital.isAcceptingPatients) {
        throw new ApiError(
            400,
            `${targetHospital.name} is currently at maximum capacity and not accepting new queue bookings.`
        );
    }

    const { hospital, ticketNumber } = await getNextTicketForHospital(hospitalId);

    const entry = await QueueEntry.create({
        ticketNumber,
        hospitalId: hospital._id,
        patientId: patient._id,
        patientName: patient.fullName,
        bookingSource: 'app',
        department: department.trim(),
        urgency,
        symptomNote: symptomNote.trim(),
        status: 'waiting',
    });

    const peopleAhead = await countPeopleAhead(entry);
    const estimatedWaitMins = peopleAhead * hospital.avgConsultationMins;

    emitHospitalUpdate(hospital._id.toString(), 'queue:updated', {
        action: 'joined',
        ticketNumber: entry.ticketNumber,
    });

    return {
        _id: entry._id.toString(),
        ticketNumber: entry.ticketNumber,
        hospital: {
            _id: hospital._id.toString(),
            name: hospital.name,
            address: hospital.address,
            avgConsultationMins: hospital.avgConsultationMins,
            location: hospital.location,
        },
        patientName: entry.patientName,
        department: entry.department,
        urgency: entry.urgency,
        symptomNote: entry.symptomNote,
        status: 'waiting',
        peopleAhead,
        estimatedWaitMins,
        createdAt: entry.createdAt,
        calledAt: entry.calledAt,
    };
};

export const getPatientActivePass = async (
    patientId: string
): Promise<ActiveQueuePass | null> => {
    const entry = await QueueEntry.findOne({
        patientId,
        status: { $in: ['waiting', 'in_progress'] },
    });

    if (!entry) {
        return null;
    }

    const hospital = await Hospital.findById(entry.hospitalId);
    if (!hospital) {
        throw new ApiError(404, 'Associated hospital not found.');
    }

    const peopleAhead = await countPeopleAhead(entry);
    const estimatedWaitMins = peopleAhead * hospital.avgConsultationMins;

    return {
        _id: entry._id.toString(),
        ticketNumber: entry.ticketNumber,
        hospital: {
            _id: hospital._id.toString(),
            name: hospital.name,
            address: hospital.address,
            avgConsultationMins: hospital.avgConsultationMins,
            location: hospital.location,
        },
        patientName: entry.patientName,
        department: entry.department,
        urgency: entry.urgency,
        symptomNote: entry.symptomNote,
        status: entry.status as 'waiting' | 'in_progress',
        peopleAhead,
        estimatedWaitMins,
        createdAt: entry.createdAt,
        calledAt: entry.calledAt,
    };
};

export const getPatientQueueHistory = async (patientId: string) => {
    return QueueEntry.find({
        patientId,
        status: { $in: ['completed', 'cancelled'] },
    })
        .populate('hospitalId', 'name address city')
        .sort({ updatedAt: -1 })
        .limit(20);
};

export const cancelPatientQueuePass = async (
    queueId: string,
    patientId: string
): Promise<IQueueEntry> => {
    const entry = await QueueEntry.findById(queueId);

    if (!entry) {
        throw new ApiError(404, 'Queue entry not found.');
    }

    if (!entry.patientId || entry.patientId.toString() !== patientId) {
        throw new ApiError(403, 'You can only cancel your own queue pass.');
    }

    if (entry.status !== 'waiting') {
        throw new ApiError(
            400,
            `Cannot cancel a queue entry that is already ${entry.status}.`
        );
    }

    entry.status = 'cancelled';
    await entry.save();

    emitHospitalUpdate(entry.hospitalId.toString(), 'queue:updated', {
        action: 'cancelled',
        ticketNumber: entry.ticketNumber,
    });

    return entry;
};

// ==========================================
// HOSPITAL STAFF FRONT-DESK OPERATIONS
// ==========================================

export const getHospitalFrontDeskQueue = async (
    hospitalId: string
): Promise<{
    stats: StaffDashboardStats;
    queue: IQueueEntry[];
}> => {
    const hospital = await Hospital.findById(hospitalId);
    if (!hospital) {
        throw new ApiError(404, 'Hospital not found.');
    }

    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);

    const [activeEntries, servedToday] = await Promise.all([
        QueueEntry.find({
            hospitalId: new mongoose.Types.ObjectId(hospitalId),
            status: { $in: ['waiting', 'in_progress'] },
        }).lean<IQueueEntry[]>(),
        QueueEntry.countDocuments({
            hospitalId: new mongoose.Types.ObjectId(hospitalId),
            status: 'completed',
            completedAt: { $gte: startOfToday },
        }),
    ]);

    // Sort: in_progress first, then urgent waiting, then standard waiting (FIFO)
    const sortedQueue = activeEntries.sort((a, b) => {
        if (a.status !== b.status) {
            return a.status === 'in_progress' ? -1 : 1;
        }
        if (a.urgency !== b.urgency) {
            return a.urgency === 'urgent' ? -1 : 1;
        }
        return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
    });

    const waitingCount = sortedQueue.filter((item) => item.status === 'waiting').length;
    const inProgressCount = sortedQueue.filter((item) => item.status === 'in_progress').length;

    return {
        stats: {
            waitingCount,
            inProgressCount,
            servedToday,
            avgWaitMins: waitingCount * hospital.avgConsultationMins,
            isAcceptingPatients: hospital.isAcceptingPatients,
            avgConsultationMins: hospital.avgConsultationMins,
        },
        queue: sortedQueue,
    };
};

export const registerWalkInPatient = async (
    input: WalkInInput
): Promise<IQueueEntry> => {
    const {
        hospitalId,
        patientName,
        department,
        urgency = 'standard',
        symptomNote = '',
    } = input;

    if (!patientName || !department) {
        throw new ApiError(400, 'Patient full name and department are required.');
    }

    if (!['standard', 'urgent'].includes(urgency)) {
        throw new ApiError(400, 'Urgency must be either standard or urgent.');
    }

    const { hospital, ticketNumber } = await getNextTicketForHospital(hospitalId);

    const entry = await QueueEntry.create({
        ticketNumber,
        hospitalId: hospital._id,
        patientId: null,
        patientName: patientName.trim(),
        bookingSource: 'walk_in',
        department: department.trim(),
        urgency,
        symptomNote: symptomNote.trim(),
        status: 'waiting',
    });

    emitHospitalUpdate(hospital._id.toString(), 'queue:updated', {
        action: 'walk_in_added',
        ticketNumber: entry.ticketNumber,
    });

    return entry;
};

export const callNextPatient = async (
    queueId: string,
    staffHospitalId: string
): Promise<IQueueEntry> => {
    const entry = await QueueEntry.findById(queueId);

    if (!entry) {
        throw new ApiError(404, 'Queue entry not found.');
    }

    if (entry.hospitalId.toString() !== staffHospitalId) {
        throw new ApiError(403, 'You cannot manage queue entries for another hospital.');
    }

    if (entry.status !== 'waiting') {
        throw new ApiError(400, `Patient is already ${entry.status}.`);
    }

    entry.status = 'in_progress';
    entry.calledAt = new Date();
    await entry.save();

    emitHospitalUpdate(staffHospitalId, 'queue:updated', {
        action: 'called',
        ticketNumber: entry.ticketNumber,
    });

    return entry;
};

export const markPatientSeen = async (
    queueId: string,
    staffHospitalId: string
): Promise<IQueueEntry> => {
    const entry = await QueueEntry.findById(queueId);

    if (!entry) {
        throw new ApiError(404, 'Queue entry not found.');
    }

    if (entry.hospitalId.toString() !== staffHospitalId) {
        throw new ApiError(403, 'You cannot manage queue entries for another hospital.');
    }

    if (!['waiting', 'in_progress'].includes(entry.status)) {
        throw new ApiError(400, `Patient visit is already ${entry.status}.`);
    }

    entry.status = 'completed';
    if (!entry.calledAt) {
        entry.calledAt = new Date();
    }
    entry.completedAt = new Date();
    await entry.save();

    emitHospitalUpdate(staffHospitalId, 'queue:updated', {
        action: 'completed',
        ticketNumber: entry.ticketNumber,
    });

    return entry;
};
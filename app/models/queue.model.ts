import mongoose, { Document, Schema } from 'mongoose';

export type BookingSource = 'app' | 'walk_in';
export type QueueUrgency = 'standard' | 'urgent';
export type QueueStatus = 'waiting' | 'in_progress' | 'completed' | 'cancelled';

export interface IQueueEntry extends Document {
    _id: mongoose.Types.ObjectId;
    ticketNumber: string;
    hospitalId: mongoose.Types.ObjectId;
    patientId: mongoose.Types.ObjectId | null;
    patientName: string;
    bookingSource: BookingSource;
    department: string;
    urgency: QueueUrgency;
    symptomNote: string;
    status: QueueStatus;
    calledAt: Date | null;
    completedAt: Date | null;
    createdAt: Date;
    updatedAt: Date;
}

/**
 * @openapi
 * components:
 *   schemas:
 *     QueueEntry:
 *       type: object
 *       properties:
 *         _id:
 *           type: string
 *           example: 67570c3d4e5f6a7b8c9d0e1f
 *         ticketNumber:
 *           type: string
 *           example: A-04
 *         hospitalId:
 *           type: string
 *           example: 67570b2c3d4e5f6a7b8c9d0e
 *         patientId:
 *           type: string
 *           nullable: true
 *           example: 67570a1b2c3d4e5f6a7b8c9d
 *         patientName:
 *           type: string
 *           example: Amaka Eze
 *         bookingSource:
 *           type: string
 *           enum: [app, walk_in]
 *           example: app
 *         department:
 *           type: string
 *           example: Emergency / Triage
 *         urgency:
 *           type: string
 *           enum: [standard, urgent]
 *           example: urgent
 *         symptomNote:
 *           type: string
 *           example: High fever and dizziness
 *         status:
 *           type: string
 *           enum: [waiting, in_progress, completed, cancelled]
 *           example: waiting
 *         calledAt:
 *           type: string
 *           format: date-time
 *           nullable: true
 *         completedAt:
 *           type: string
 *           format: date-time
 *           nullable: true
 *         createdAt:
 *           type: string
 *           format: date-time
 */
const queueSchema = new Schema<IQueueEntry>(
    {
        ticketNumber: {
            type: String,
            required: [true, 'Ticket number is required'],
            trim: true,
        },
        hospitalId: {
            type: Schema.Types.ObjectId,
            ref: 'Hospital',
            required: [true, 'Hospital ID is required'],
            index: true,
        },
        patientId: {
            type: Schema.Types.ObjectId,
            ref: 'User',
            default: null,
            index: true,
        },
        patientName: {
            type: String,
            required: [true, 'Patient name is required'],
            trim: true,
        },
        bookingSource: {
            type: String,
            enum: ['app', 'walk_in'],
            required: true,
        },
        department: {
            type: String,
            required: [true, 'Department is required'],
            trim: true,
        },
        urgency: {
            type: String,
            enum: ['standard', 'urgent'],
            default: 'standard',
            required: true,
        },
        symptomNote: {
            type: String,
            default: '',
            trim: true,
        },
        status: {
            type: String,
            enum: ['waiting', 'in_progress', 'completed', 'cancelled'],
            default: 'waiting',
            required: true,
        },
        calledAt: {
            type: Date,
            default: null,
        },
        completedAt: {
            type: Date,
            default: null,
        },
    },
    {
        timestamps: true,
        toJSON: {
            transform(_doc, ret: Record<string, unknown>) {
                delete ret.__v;
                return ret;
            },
        },
    }
);

// Fast lookup for live hospital queue sorting & "people ahead" calculation
queueSchema.index({ hospitalId: 1, status: 1, urgency: -1, createdAt: 1 });

export const QueueEntry = mongoose.model<IQueueEntry>('QueueEntry', queueSchema);
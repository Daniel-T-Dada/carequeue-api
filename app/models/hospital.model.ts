import mongoose, { Document, Schema } from 'mongoose';

export interface IHospital extends Document {
    _id: mongoose.Types.ObjectId;
    osmId?: string;
    name: string;
    address: string;
    city: string;
    location: {
        type: 'Point';
        coordinates: [number, number]; // [longitude, latitude]
    };
    departments: string[];
    avgConsultationMins: number;
    isAcceptingPatients: boolean;
    dailyTicketSeq: number;
    createdAt: Date;
    updatedAt: Date;
}

/**
 * @openapi
 * components:
 *   schemas:
 *     Hospital:
 *       type: object
 *       properties:
 *         _id:
 *           type: string
 *           example: 67570b2c3d4e5f6a7b8c9d0e
 *         osmId:
 *           type: string
 *           example: node/123456789
 *         name:
 *           type: string
 *           example: St. Nicholas Hospital
 *         address:
 *           type: string
 *           example: 57 Campbell Street, Lagos Island, Lagos
 *         city:
 *           type: string
 *           example: Lagos, NG
 *         location:
 *           type: object
 *           properties:
 *             type:
 *               type: string
 *               example: Point
 *             coordinates:
 *               type: array
 *               items:
 *                 type: number
 *               example: [3.3947, 6.4541]
 *         departments:
 *           type: array
 *           items:
 *             type: string
 *           example: ["Emergency / Triage", "General Outpatient", "Pediatrics"]
 *         avgConsultationMins:
 *           type: number
 *           example: 15
 *         isAcceptingPatients:
 *           type: boolean
 *           example: true
 */
const hospitalSchema = new Schema<IHospital>(
    {
        osmId: {
            type: String,
            unique: true,
            sparse: true,
            trim: true,
        },
        name: {
            type: String,
            required: [true, 'Hospital name is required'],
            trim: true,
        },
        address: {
            type: String,
            required: [true, 'Hospital address is required'],
            trim: true,
        },
        city: {
            type: String,
            default: 'Lagos, NG',
            trim: true,
        },
        location: {
            type: {
                type: String,
                enum: ['Point'],
                default: 'Point',
                required: true,
            },
            coordinates: {
                type: [Number],
                required: [true, 'Coordinates [lng, lat] are required'],
            },
        },
        departments: {
            type: [String],
            default: ['Emergency / Triage', 'General Outpatient', 'Pediatrics'],
        },
        avgConsultationMins: {
            type: Number,
            default: 15,
            min: [1, 'Average consultation time must be at least 1 minute'],
        },
        isAcceptingPatients: {
            type: Boolean,
            default: true,
        },
        dailyTicketSeq: {
            type: Number,
            default: 0,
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

hospitalSchema.index({ location: '2dsphere' });
hospitalSchema.index({ name: 'text', address: 'text' });

export const Hospital = mongoose.model<IHospital>('Hospital', hospitalSchema);
import mongoose, { Document, Model, Schema } from 'mongoose';
import bcrypt from 'bcryptjs';

export type UserRole = 'patient' | 'staff';

export interface IMedicalInfo {
    bloodGroup: string;
    allergies: string;
    emergencyContact: string;
}

export interface IUser extends Document {
    _id: mongoose.Types.ObjectId;
    fullName: string;
    email: string;
    phone: string;
    password: string;
    role: UserRole;
    hospitalId: mongoose.Types.ObjectId | null;
    staffBadgeId?: string;
    medicalInfo: IMedicalInfo;
    createdAt: Date;
    updatedAt: Date;
}

export interface IUserMethods {
    comparePassword(candidatePassword: string): Promise<boolean>;
}

type UserModel = Model<IUser, Record<string, never>, IUserMethods>;

/**
 * @openapi
 * components:
 *   schemas:
 *     MedicalInfo:
 *       type: object
 *       properties:
 *         bloodGroup:
 *           type: string
 *           example: O+
 *         allergies:
 *           type: string
 *           example: Penicillin
 *         emergencyContact:
 *           type: string
 *           example: +234 801 234 5678
 *     User:
 *       type: object
 *       properties:
 *         _id:
 *           type: string
 *           example: 67570a1b2c3d4e5f6a7b8c9d
 *         fullName:
 *           type: string
 *           example: Daniel Okafor
 *         email:
 *           type: string
 *           example: daniel@example.com
 *         phone:
 *           type: string
 *           example: +234 801 234 5678
 *         role:
 *           type: string
 *           enum: [patient, staff]
 *           example: patient
 *         hospitalId:
 *           type: string
 *           nullable: true
 *           example: null
 *         staffBadgeId:
 *           type: string
 *           example: "#402"
 *         medicalInfo:
 *           $ref: '#/components/schemas/MedicalInfo'
 *         createdAt:
 *           type: string
 *           format: date-time
 */
const userSchema = new Schema<IUser, UserModel, IUserMethods>(
    {
        fullName: {
            type: String,
            required: [true, 'Full name is required'],
            trim: true,
        },
        email: {
            type: String,
            required: [true, 'Email address is required'],
            unique: true,
            lowercase: true,
            trim: true,
        },
        phone: {
            type: String,
            required: [true, 'Phone number is required'],
            trim: true,
        },
        password: {
            type: String,
            required: [true, 'Password is required'],
            minlength: [6, 'Password must be at least 6 characters'],
            select: false,
        },
        role: {
            type: String,
            enum: ['patient', 'staff'],
            default: 'patient',
            required: true,
        },
        hospitalId: {
            type: Schema.Types.ObjectId,
            ref: 'Hospital',
            default: null,
        },
        staffBadgeId: {
            type: String,
            default: undefined,
        },
        medicalInfo: {
            bloodGroup: { type: String, default: '' },
            allergies: { type: String, default: '' },
            emergencyContact: { type: String, default: '' },
        },
    },
    {
        timestamps: true,
        toJSON: {
            transform(_doc, ret: Record<string, unknown>) {
                delete ret.password;
                delete ret.__v;
                return ret;
            },
        },
    }
);

userSchema.pre('save', async function () {
    if (this.role === 'staff' && !this.staffBadgeId) {
        const randomCode = Math.floor(100 + Math.random() * 900);
        this.staffBadgeId = `#${randomCode}`;
    }

    if (!this.isModified('password')) return;

    const salt = await bcrypt.genSalt(10);
    this.password = await bcrypt.hash(this.password, salt);
});

userSchema.methods.comparePassword = async function (
    candidatePassword: string
): Promise<boolean> {
    return bcrypt.compare(candidatePassword, this.password);
};

export const User = mongoose.model<IUser, UserModel>('User', userSchema);
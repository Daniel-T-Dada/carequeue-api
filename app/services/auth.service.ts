import jwt from 'jsonwebtoken';
import { env } from '@/config/env.js';
import { User, IUser, UserRole } from '@/models/user.model.js';
import { Hospital } from '@/models/hospital.model.js';
import { ApiError } from '@/utils/ApiError.js';

interface SignupInput {
    fullName: string;
    email: string;
    phone: string;
    password: string;
    role?: UserRole;
}

interface SigninInput {
    email: string;
    password: string;
}

const generateToken = (userId: string): string => {
    return jwt.sign({ id: userId }, env.JWT_SECRET, {
        expiresIn: env.JWT_EXPIRES_IN as jwt.SignOptions['expiresIn'],
    });
};

export const signupUser = async (
    input: SignupInput
): Promise<{ token: string; user: IUser }> => {
    const { fullName, email, phone, password, role = 'patient' } = input;

    if (!fullName || !email || !phone || !password) {
        throw new ApiError(400, 'Full name, email, phone, and password are required.');
    }

    if (!['patient', 'staff'].includes(role)) {
        throw new ApiError(400, 'Role must be either patient or staff.');
    }

    const existingUser = await User.findOne({ email: email.toLowerCase().trim() });
    if (existingUser) {
        throw new ApiError(409, 'An account with this email already exists.');
    }

    const user = await User.create({
        fullName,
        email,
        phone,
        password,
        role,
        hospitalId: null, // Staff selects their hospital on the next screen
    });

    const token = generateToken(user._id.toString());
    return { token, user };
};

export const signinUser = async (
    input: SigninInput
): Promise<{ token: string; user: IUser }> => {
    const { email, password } = input;

    if (!email || !password) {
        throw new ApiError(400, 'Email and password are required.');
    }

    const user = await User.findOne({ email: email.toLowerCase().trim() }).select('+password');
    if (!user) {
        throw new ApiError(401, 'Invalid email or password.');
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
        throw new ApiError(401, 'Invalid email or password.');
    }

    const token = generateToken(user._id.toString());
    return { token, user };
};

export const assignStaffHospital = async (
    userId: string,
    hospitalId: string
): Promise<IUser> => {
    if (!hospitalId) {
        throw new ApiError(400, 'hospitalId is required.');
    }

    const hospital = await Hospital.findById(hospitalId);
    if (!hospital) {
        throw new ApiError(404, 'Selected hospital not found.');
    }

    const user = await User.findByIdAndUpdate(
        userId,
        { hospitalId: hospital._id },
        { new: true, runValidators: true }
    );

    if (!user) {
        throw new ApiError(404, 'User not found.');
    }

    return user;
};

export const getCurrentUser = async (userId: string): Promise<IUser> => {
    const user = await User.findById(userId).populate('hospitalId', 'name address city');
    if (!user) {
        throw new ApiError(404, 'User not found.');
    }
    return user;
};
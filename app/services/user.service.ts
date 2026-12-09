import { User, IUser, IMedicalInfo } from '@/models/user.model.js';
import { ApiError } from '@/utils/ApiError.js';

export const updatePatientMedicalId = async (
    userId: string,
    payload: Partial<IMedicalInfo>
): Promise<IUser> => {
    const updates: Record<string, string> = {};

    if (payload.bloodGroup !== undefined) {
        updates['medicalInfo.bloodGroup'] = payload.bloodGroup.trim();
    }
    if (payload.allergies !== undefined) {
        updates['medicalInfo.allergies'] = payload.allergies.trim();
    }
    if (payload.emergencyContact !== undefined) {
        updates['medicalInfo.emergencyContact'] = payload.emergencyContact.trim();
    }

    const user = await User.findByIdAndUpdate(
        userId,
        { $set: updates },
        { new: true, runValidators: true }
    );

    if (!user) {
        throw new ApiError(404, 'Patient profile not found.');
    }

    return user;
};
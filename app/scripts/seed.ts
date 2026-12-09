import mongoose from 'mongoose';
import { connectDB } from '@/config/db.js';
import { Hospital } from '@/models/hospital.model.js';
import { User } from '@/models/user.model.js';
import { QueueEntry } from '@/models/queue.model.js';
import {
    ensureFallbackHospitals,
    syncHospitalsFromOverpass,
} from '@/services/overpass.service.js';

const seedDatabase = async (): Promise<void> => {
    await connectDB();

    console.log('1. Seeding baseline Lagos hospitals...');
    await ensureFallbackHospitals();

    console.log('2. Pulling nearby real hospital names from OpenStreetMap Overpass...');
    const osmCount = await syncHospitalsFromOverpass(6.4541, 3.3947, 8000);
    console.log(`   Imported ${osmCount} additional hospitals from Overpass.`);

    const stNicholas = await Hospital.findOne({ osmId: 'seed/st-nicholas-lagos' });
    const reddington = await Hospital.findOne({ osmId: 'seed/reddington-vi' });

    if (!stNicholas || !reddington) {
        throw new Error('Failed to locate seeded hospitals.');
    }

    console.log('3. Seeding demo Patient and Staff accounts...');
    let patient = await User.findOne({ email: 'daniel@example.com' });
    if (!patient) {
        patient = await User.create({
            fullName: 'Daniel Okafor',
            email: 'daniel@example.com',
            phone: '+234 801 234 5678',
            password: 'password123',
            role: 'patient',
            medicalInfo: {
                bloodGroup: 'O+',
                allergies: 'Penicillin',
                emergencyContact: '+234 809 876 5432',
            },
        });
    }

    let staff = await User.findOne({ email: 'sarah@example.com' });
    if (!staff) {
        staff = await User.create({
            fullName: 'Nurse Sarah',
            email: 'sarah@example.com',
            phone: '+234 802 345 6789',
            password: 'password123',
            role: 'staff',
            hospitalId: stNicholas._id,
            staffBadgeId: '#402',
        });
    }

    console.log('4. Seeding initial live queue entries...');
    const existingQueueCount = await QueueEntry.countDocuments({ hospitalId: stNicholas._id });
    if (existingQueueCount === 0) {
        await QueueEntry.create([
            {
                ticketNumber: 'A-01',
                hospitalId: stNicholas._id,
                patientId: null,
                patientName: 'Amaka Eze',
                bookingSource: 'app',
                department: 'Emergency / Triage',
                urgency: 'urgent',
                symptomNote: 'Severe migraine and dizziness',
                status: 'waiting',
            },
            {
                ticketNumber: 'A-02',
                hospitalId: stNicholas._id,
                patientId: null,
                patientName: 'Tunde Bakare',
                bookingSource: 'walk_in',
                department: 'General Outpatient',
                urgency: 'standard',
                symptomNote: '',
                status: 'waiting',
            },
            {
                ticketNumber: 'A-03',
                hospitalId: reddington._id,
                patientId: null,
                patientName: 'Chidinma Nwosu',
                bookingSource: 'walk_in',
                department: 'Emergency / Triage',
                urgency: 'standard',
                symptomNote: '',
                status: 'waiting',
            },
        ]);

        stNicholas.dailyTicketSeq = 2;
        await stNicholas.save();

        reddington.dailyTicketSeq = 3;
        await reddington.save();
    }

    console.log('\nSeed complete!');
    console.log('Demo Patient -> daniel@example.com / password123');
    console.log('Demo Staff   -> sarah@example.com  / password123 (Assigned: St. Nicholas Hospital)');

    await mongoose.disconnect();
    process.exit(0);
};

seedDatabase().catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
});
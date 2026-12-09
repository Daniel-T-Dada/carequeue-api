export interface SeedHospitalInput {
    osmId: string;
    name: string;
    address: string;
    city: string;
    coordinates: [number, number]; // [lng, lat]
    avgConsultationMins: number;
}

export const FALLBACK_HOSPITALS: SeedHospitalInput[] = [
    {
        osmId: 'seed/st-nicholas-lagos',
        name: 'St. Nicholas Hospital',
        address: '57 Campbell Street, Lagos Island, Lagos',
        city: 'Lagos, NG',
        coordinates: [3.3947, 6.4541],
        avgConsultationMins: 15,
    },
    {
        osmId: 'seed/reddington-vi',
        name: 'Reddington Hospital',
        address: '12 Idowu Martins Street, Victoria Island, Lagos',
        city: 'Lagos, NG',
        coordinates: [3.4158, 6.4311],
        avgConsultationMins: 12,
    },
    {
        osmId: 'seed/lagoon-ikoyi',
        name: 'Lagoon Hospitals',
        address: '17B Bourdillon Road, Ikoyi, Lagos',
        city: 'Lagos, NG',
        coordinates: [3.4355, 6.4474],
        avgConsultationMins: 15,
    },
    {
        osmId: 'seed/general-hospital-lagos',
        name: 'General Hospital Lagos',
        address: '1-3 Broad Street, Lagos Island, Lagos',
        city: 'Lagos, NG',
        coordinates: [3.3895, 6.4532],
        avgConsultationMins: 10,
    },
    {
        osmId: 'seed/first-consultant-obalende',
        name: 'First Consultant Medical Centre',
        address: '16-24 St. Gregory College Road, Obalende, Lagos',
        city: 'Lagos, NG',
        coordinates: [3.4089, 6.4468],
        avgConsultationMins: 15,
    },
    {
        osmId: 'seed/evercare-lekki',
        name: 'Evercare Hospital Lekki',
        address: '1 Admiralty Way, Lekki Phase 1, Lagos',
        city: 'Lagos, NG',
        coordinates: [3.4673, 6.4433],
        avgConsultationMins: 15,
    },
];
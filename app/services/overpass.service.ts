import { env } from '@/config/env.js';
import { Hospital } from '@/models/hospital.model.js';
import { FALLBACK_HOSPITALS } from '@/utils/fallbackHospitals.js';

interface OverpassElement {
    type: 'node' | 'way' | 'relation';
    id: number;
    lat?: number;
    lon?: number;
    center?: {
        lat: number;
        lon: number;
    };
    tags?: Record<string, string>;
}

interface OverpassResponse {
    elements?: OverpassElement[];
}

const buildOverpassQuery = (lat: number, lng: number, radiusMeters = 8000): string => `
  [out:json][timeout:10];
  (
    node["amenity"="hospital"](around:${radiusMeters},${lat},${lng});
    way["amenity"="hospital"](around:${radiusMeters},${lat},${lng});
    node["healthcare"="hospital"](around:${radiusMeters},${lat},${lng});
    way["healthcare"="hospital"](around:${radiusMeters},${lat},${lng});
  );
  out center tags 25;
`;

const formatOsmAddress = (tags: Record<string, string>): string => {
    const parts = [
        tags['addr:housenumber'],
        tags['addr:street'],
        tags['addr:suburb'] || tags['addr:neighbourhood'],
        tags['addr:city'] || 'Lagos',
    ].filter(Boolean);

    return parts.length > 1 ? parts.join(', ') : 'Nearby Medical Facility, Lagos';
};

export const ensureFallbackHospitals = async (): Promise<void> => {
    const operations = FALLBACK_HOSPITALS.map((item) => ({
        updateOne: {
            filter: { osmId: item.osmId },
            update: {
                $setOnInsert: {
                    osmId: item.osmId,
                    name: item.name,
                    address: item.address,
                    city: item.city,
                    location: {
                        type: 'Point' as const,
                        coordinates: item.coordinates,
                    },
                    departments: ['Emergency / Triage', 'General Outpatient', 'Pediatrics'],
                    avgConsultationMins: item.avgConsultationMins,
                    isAcceptingPatients: true,
                    dailyTicketSeq: 0,
                },
            },
            upsert: true,
        },
    }));

    await Hospital.bulkWrite(operations);
};

export const syncHospitalsFromOverpass = async (
    lat: number,
    lng: number,
    radiusMeters = 8000
): Promise<number> => {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 6000);

    try {
        const response = await fetch(env.OVERPASS_URL, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/x-www-form-urlencoded',
            },
            body: `data=${encodeURIComponent(buildOverpassQuery(lat, lng, radiusMeters))}`,
            signal: controller.signal,
        });

        if (!response.ok) {
            throw new Error(`Overpass API responded with status ${response.status}`);
        }

        const data = (await response.json()) as OverpassResponse;
        const elements = data.elements || [];

        const validHospitals = elements.filter((el) => {
            const hasName = Boolean(el.tags?.name?.trim());
            const hasCoords =
                (typeof el.lat === 'number' && typeof el.lon === 'number') ||
                (typeof el.center?.lat === 'number' && typeof el.center?.lon === 'number');
            return hasName && hasCoords;
        });

        if (validHospitals.length === 0) {
            return 0;
        }

        const operations = validHospitals.map((el) => {
            const osmId = `${el.type}/${el.id}`;
            const latitude = el.lat ?? el.center!.lat;
            const longitude = el.lon ?? el.center!.lon;
            const tags = el.tags || {};

            return {
                updateOne: {
                    filter: { osmId },
                    update: {
                        $setOnInsert: {
                            osmId,
                            name: tags.name.trim(),
                            address: formatOsmAddress(tags),
                            city: tags['addr:city'] || 'Lagos, NG',
                            location: {
                                type: 'Point' as const,
                                coordinates: [longitude, latitude] as [number, number],
                            },
                            departments: ['Emergency / Triage', 'General Outpatient', 'Pediatrics'],
                            avgConsultationMins: 15,
                            isAcceptingPatients: true,
                            dailyTicketSeq: 0,
                        },
                    },
                    upsert: true,
                },
            };
        });

        const result = await Hospital.bulkWrite(operations);
        return result.upsertedCount;
    } catch (error) {
        console.warn('Overpass sync skipped/timed out, using stored hospitals:', (error as Error).message);
        return 0;
    } finally {
        clearTimeout(timeoutId);
    }
};
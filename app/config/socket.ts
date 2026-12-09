import { Server as HttpServer } from 'node:http';
import { Server, Socket } from 'socket.io';

let io: Server | null = null;

export const initSocket = (httpServer: HttpServer): Server => {
    io = new Server(httpServer, {
        cors: {
            origin: '*',
            methods: ['GET', 'POST', 'PATCH'],
        },
    });

    io.on('connection', (socket: Socket) => {
        socket.on('join:hospital', (hospitalId: string) => {
            if (hospitalId) {
                socket.join(`hospital:${hospitalId}`);
            }
        });

        socket.on('leave:hospital', (hospitalId: string) => {
            if (hospitalId) {
                socket.leave(`hospital:${hospitalId}`);
            }
        });
    });

    return io;
};

export const emitHospitalUpdate = (
    hospitalId: string,
    event: 'queue:updated' | 'hospital:updated' = 'queue:updated',
    payload: Record<string, unknown> = {}
): void => {
    if (!io || !hospitalId) return;
    io.to(`hospital:${hospitalId}`).emit(event, {
        hospitalId,
        timestamp: new Date().toISOString(),
        ...payload,
    });
};
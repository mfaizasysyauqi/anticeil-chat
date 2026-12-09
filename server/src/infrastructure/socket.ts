import type { FastifyInstance } from 'fastify';
import { Server as SocketIOServer } from 'socket.io';
import { env } from '../config/env';
import { verifyJwtToken, verifyPrincipalActive } from './db';

export function attachSocketServer(app: FastifyInstance): SocketIOServer {
  const existing = (app as any).io as SocketIOServer | undefined;
  if (existing) return existing;

  const io = new SocketIOServer(app.server, {
    path: '/api/socket.io',
    cors: {
      origin: (origin, callback) => {
        if (!origin || env.isAllowedOrigin(origin)) {
          callback(null, true);
        } else {
          callback(new Error('Origin not allowed by CORS'), false);
        }
      },
      credentials: true,
    },
    transports: ['websocket', 'polling'],
  });

  io.on('connection', async (socket) => {
    const auth = (socket.handshake.auth || {}) as Record<string, any>;
    const token = typeof auth.token === 'string' ? auth.token : '';
    const projectId = typeof auth.projectId === 'string' ? auth.projectId : '';

    if (token) {
      const verified = verifyJwtToken(token);
      const active = verified ? await verifyPrincipalActive(verified) : null;

      if (active) {
        socket.data.principal = active;
        socket.data.userId = active.id || active.sub;
        const tokenProjectId = active.projectId;
        if (tokenProjectId && (!projectId || projectId === tokenProjectId)) {
          socket.data.projectId = tokenProjectId;
          socket.join(String(tokenProjectId));
        }
        const platformId = active.platform?.id || active.platformId;
        if (platformId) {
          socket.data.platformId = platformId;
          socket.join(String(platformId));
        }
        if (socket.data.userId) {
          socket.join(String(socket.data.userId));
        }
      }
    }
  });

  (app as any).io = io;
  return io;
}

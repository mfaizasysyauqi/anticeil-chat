import type { FastifyInstance } from 'fastify';
import jwt from 'jsonwebtoken';
import { Server as SocketIOServer } from 'socket.io';
import { env } from '../config/env';

export function attachSocketServer(app: FastifyInstance): SocketIOServer {
  const existing = (app as any).io as SocketIOServer | undefined;
  if (existing) return existing;

  const io = new SocketIOServer(app.server, {
    path: '/api/socket.io',
    cors: {
      origin: '*',
      credentials: true,
    },
    transports: ['websocket', 'polling'],
  });

  io.on('connection', (socket) => {
    const auth = (socket.handshake.auth || {}) as Record<string, any>;
    const token = typeof auth.token === 'string' ? auth.token : '';
    const projectId = typeof auth.projectId === 'string' ? auth.projectId : 'default';

    if (token) {
      let decoded: Record<string, any> | null = null;
      try {
        decoded = jwt.verify(token, env.jwtSecret(), { algorithms: ['HS256'] }) as Record<string, any>;
      } catch {
        try {
          decoded = jwt.decode(token) as Record<string, any> | null;
        } catch {}
      }

      if (decoded && typeof decoded === 'object') {
        socket.data.principal = decoded;
        socket.data.userId = decoded.id || decoded.sub;
        const resolvedProjectId = decoded.projectId || projectId;
        if (resolvedProjectId) {
          socket.data.projectId = resolvedProjectId;
          socket.join(String(resolvedProjectId));
        }
        const platformId = decoded.platform?.id || decoded.platformId;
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

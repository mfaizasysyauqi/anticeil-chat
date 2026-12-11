import jwt from 'jsonwebtoken';
import { env } from '../../../../core/config/env';

class LiveKitService {
  isConfigured(): boolean {
    return Boolean(env.livekit.url() && env.livekit.apiKey() && env.livekit.apiSecret());
  }

  getPublicUrl(): string {
    return env.livekit.url();
  }

  createRoomToken(opts: {
    roomName: string;
    identity: string;
    name: string;
    metadata?: string;
    canPublish?: boolean;
  }): string {
    const apiKey = env.livekit.apiKey();
    const apiSecret = env.livekit.apiSecret();
    if (!apiKey || !apiSecret || !env.livekit.url()) {
      throw new Error('LiveKit is not configured');
    }

    const now = Math.floor(Date.now() / 1000);
    return jwt.sign(
      {
        iss: apiKey,
        sub: opts.identity,
        nbf: now - 5,
        exp: now + 6 * 3600,
        name: opts.name,
        ...(opts.metadata ? { metadata: opts.metadata } : {}),
        video: {
          roomJoin: true,
          room: opts.roomName,
          canPublish: opts.canPublish ?? true,
          canSubscribe: true,
          canPublishData: true,
        },
      },
      apiSecret,
      { algorithm: 'HS256' }
    );
  }
}

export const livekitService = new LiveKitService();

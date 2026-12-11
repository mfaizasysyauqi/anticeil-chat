import { HttpUpstreamError } from '../../data/repositories/atlas-voice.types';

export function sendErrorReply(reply: any, err: any, fallbackMessage: string) {
  if (err instanceof HttpUpstreamError) {
    return reply.status(err.statusCode).send({ error: err.code, message: err.message });
  }
  return reply.status(500).send({ error: 'INTERNAL_ERROR', message: err?.message || fallbackMessage });
}

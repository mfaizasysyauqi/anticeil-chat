import crypto from 'crypto';
import type { FastifyRequest } from 'fastify';
import { env } from '../../../../core/config/env';

export interface MayarPaymentInput {
  name: string;
  email: string;
  amount: number;
  redirectUrl: string;
  description: string;
}

class MayarService {
  isConfigured(): boolean {
    return env.mayar.apiKey().length > 0;
  }

  async createPaymentLink(input: MayarPaymentInput): Promise<{ id: string; link: string }> {
    const apiKey = env.mayar.apiKey();
    const baseUrl = env.mayar.baseUrl();
    if (!apiKey) {
      throw new Error('Mayar API key is not configured');
    }

    const res = await fetch(`${baseUrl}/payment/create`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        name: input.name,
        email: input.email,
        amount: Math.round(input.amount),
        mobile: '080000000000',
        redirectUrl: input.redirectUrl,
        description: input.description,
        expiredAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
      }),
    });

    const json = (await res.json()) as any;
    const data = json?.data || json;
    const id = data?.id || data?.paymentLinkId;
    const link = data?.link || data?.paymentUrl;

    if (!res.ok || !id || !link) {
      throw new Error(json?.messages || json?.message || 'Gagal membuat link pembayaran Mayar');
    }

    return { id: String(id), link: String(link) };
  }

  async getPaymentStatus(paymentId: string): Promise<{ status: string; isPaid: boolean }> {
    const apiKey = env.mayar.apiKey();
    const baseUrl = env.mayar.baseUrl();
    if (!apiKey) {
      throw new Error('Mayar API key is not configured');
    }

    const res = await fetch(`${baseUrl}/payment/${encodeURIComponent(paymentId)}`, {
      headers: { Authorization: `Bearer ${apiKey}` },
    });
    const json = (await res.json()) as any;
    const data = json?.data || json;
    const status = String(data?.status || '').toLowerCase();
    return {
      status,
      isPaid: status === 'paid' || status === 'settled' || status === 'success',
    };
  }

  verifyWebhookToken(req: FastifyRequest): boolean {
    const expected = env.mayar.webhookToken();
    if (!expected) return false;
    const incoming = String(
      (req.headers['x-callback-token'] as string | undefined) ||
        (req.headers['x-mayar-token'] as string | undefined) ||
        (req.headers['authorization'] as string | undefined)?.replace(/^Bearer\s+/i, '') ||
        ''
    ).trim();
    if (!incoming) return false;
    const expBuf = Buffer.from(expected, 'utf8');
    const incBuf = Buffer.from(incoming, 'utf8');
    if (expBuf.length !== incBuf.length) return false;
    return crypto.timingSafeEqual(expBuf, incBuf);
  }
}

export const mayarService = new MayarService();

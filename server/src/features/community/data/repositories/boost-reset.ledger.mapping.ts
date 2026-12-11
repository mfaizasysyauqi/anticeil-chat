import {
  type BoostGrantSource,
  type BoostGrantStatus,
  type BoostLedgerRecord,
} from './boost-reset.schedule';
import { addCalendarMonthsUTC } from '../../domain/usecases/add-calendar-months-utc';

export function mapBoosterRow(r: any): BoostLedgerRecord {
  const startedAtDate = r.started_at ? new Date(r.started_at) : r.created_at ? new Date(r.created_at) : new Date();
  const expiresAtDate = r.expires_at ? new Date(r.expires_at) : addCalendarMonthsUTC(startedAtDate, 1);
  return {
    id: String(r.id),
    hubId: String(r.hub_id),
    userId: String(r.user_id),
    boostCount: Math.max(1, Number(r.boost_count ?? 1)),
    startedAt: startedAtDate.toISOString(),
    expiresAt: expiresAtDate.toISOString(),
    status: (r.status || 'active') as BoostGrantStatus,
    source: (r.source || 'manual') as BoostGrantSource,
    expiredAt: r.expired_at ? new Date(r.expired_at).toISOString() : null,
  };
}

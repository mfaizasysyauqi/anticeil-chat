import type { CommunityAuditRepository } from '../../domain/repositories/community-audit-repository';
import * as audit from './audit.service';

export const communityAuditRepository: CommunityAuditRepository = {
  resolveActorIdentity: (params) => audit.resolveActorIdentity(params),
  buildHubUpdateChanges: (oldHub, patch) => audit.buildHubUpdateChanges(oldHub, patch),
  recordColonyAuditLog: (params) => audit.recordColonyAuditLog(params),
  queryColonyAuditLogs: (params) => audit.queryColonyAuditLogs(params),
};

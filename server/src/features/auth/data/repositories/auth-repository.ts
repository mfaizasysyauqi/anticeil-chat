import type { AuthRepository } from '../../domain/repositories/auth-repository';
import {
  ensureCoreAuthTables,
  exchangeGithubCode,
  exchangeGoogleCode,
  generateApId,
  provisionAndIssueSession,
  runEnterpriseDomainCapture,
} from './auth.service';

export const authRepository: AuthRepository = {
  generateApId,
  ensureCoreAuthTables,
  runEnterpriseDomainCapture,
  provisionAndIssueSession,
  exchangeGoogleCode,
  exchangeGithubCode,
};

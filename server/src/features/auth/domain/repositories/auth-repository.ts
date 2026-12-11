import type { IssueSessionParams, IssuedSession, OAuthProfile } from '../entities/auth.types';

export interface AuthRepository {
  generateApId(length?: number): string;
  ensureCoreAuthTables(): Promise<void>;
  runEnterpriseDomainCapture(userId?: string | null, email?: string | null): Promise<unknown[]>;
  provisionAndIssueSession(params: IssueSessionParams): Promise<IssuedSession>;
  exchangeGoogleCode(code: string, redirectUri?: string): Promise<OAuthProfile>;
  exchangeGithubCode(code: string): Promise<OAuthProfile>;
}

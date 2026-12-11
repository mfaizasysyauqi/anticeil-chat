import type { GitHubMcpActionParams, GitHubOAuthProfile } from '../entities/connector.types';

export interface ConnectorsRepository {
  exchangeGitHubOAuthCode(code: string, redirectUri?: string): Promise<GitHubOAuthProfile>;
  runGitHubMcpAction(accessToken: string, params: GitHubMcpActionParams): Promise<unknown>;
}

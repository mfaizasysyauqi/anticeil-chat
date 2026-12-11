import type { ConnectorsRepository } from '../../domain/repositories/connectors-repository';
import { exchangeGitHubOAuthCode, runGitHubMcpAction } from './github.service';

export const connectorsRepository: ConnectorsRepository = {
  exchangeGitHubOAuthCode,
  runGitHubMcpAction,
};

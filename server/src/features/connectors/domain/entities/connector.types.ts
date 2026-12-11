export interface GitHubOAuthProfile {
  accessToken: string;
  login: string;
  name: string;
  avatarUrl?: string;
  htmlUrl?: string;
  bio?: string;
  publicRepos?: number;
}

export interface GitHubMcpActionParams {
  action?: string;
  owner?: string;
  repo?: string;
  path?: string;
  query?: string;
  title?: string;
  body?: string;
}

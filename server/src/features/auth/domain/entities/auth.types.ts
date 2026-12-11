export interface OAuthProfile {
  email: string;
  firstName: string;
  lastName: string;
  imageUrl: string | null;
}

export interface IssueSessionParams {
  email: string;
  firstName: string;
  lastName: string;
  imageUrl?: string | null;
  provider: string;
  passwordHash?: string;
}

export interface IssuedSession {
  id: string;
  created: unknown;
  updated: unknown;
  email: string;
  firstName: string;
  lastName: string;
  username: string;
  imageUrl: string | null | undefined;
  trackEvents: boolean | null | undefined;
  newsLetter: boolean | null | undefined;
  verified: boolean | null | undefined;
  platformId: string;
  platformRole: string;
  status: string;
  externalId: string | null | undefined;
  projectId: string;
  token: string;
}

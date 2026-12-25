interface ApiErrorParams {
  message: string;
  status?: number;
  code?: string;
}

export class ApiError extends Error {
  readonly status?: number;
  readonly code?: string;

  constructor({ message, status, code }: ApiErrorParams) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

export type { ApiErrorParams };

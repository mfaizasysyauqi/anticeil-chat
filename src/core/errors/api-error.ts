interface ApiErrorParams {
  message: string;
  status?: number;
}

export class ApiError extends Error {
  readonly status?: number;

  constructor({ message, status }: ApiErrorParams) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export type { ApiErrorParams };

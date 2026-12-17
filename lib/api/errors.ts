export type ErrorCode =
  | 'VALIDATION_ERROR'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'UNPROCESSABLE'
  | 'RATE_LIMITED'
  | 'PAYLOAD_TOO_LARGE'
  | 'UNSUPPORTED_MEDIA_TYPE'
  | 'INTERNAL_ERROR';

export class AppError extends Error {
  constructor(
    public readonly code: ErrorCode,
    message: string,
    public readonly status: number,
    public readonly details?: unknown[],
    public readonly headers?: Record<string, string>,
  ) {
    super(message);
    this.name = 'AppError';
  }
}

export function unauthorized(message = 'Authentication required') {
  return new AppError('UNAUTHORIZED', message, 401);
}

export function forbidden(message = 'Access denied') {
  return new AppError('FORBIDDEN', message, 403);
}

export function notFound(resource = 'Resource') {
  return new AppError('NOT_FOUND', `${resource} not found`, 404);
}

export function conflict(message: string) {
  return new AppError('CONFLICT', message, 409);
}

export function unprocessable(message: string, details?: unknown[]) {
  return new AppError('UNPROCESSABLE', message, 422, details);
}

export function validationError(message: string, details?: unknown[]) {
  return new AppError('VALIDATION_ERROR', message, 400, details);
}

export function payloadTooLarge() {
  return new AppError('PAYLOAD_TOO_LARGE', 'Request size exceeds the maximum limit', 413);
}

export function rateLimited(retryAfterSeconds: number) {
  return new AppError(
    'RATE_LIMITED',
    'Too many requests. Please try again later',
    429,
    undefined,
    { 'Retry-After': String(Math.max(1, retryAfterSeconds)) },
  );
}

export function unsupportedMediaType() {
  return new AppError('UNSUPPORTED_MEDIA_TYPE', 'Request Content-Type is not supported', 415);
}

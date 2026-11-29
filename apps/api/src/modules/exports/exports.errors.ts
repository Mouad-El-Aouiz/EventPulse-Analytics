import { AppError } from '../../errors/app-error.js';

export function exportNotFoundError(): AppError {
  return new AppError('Export not found', {
    statusCode: 404,
    code: 'EXP_NOT_FOUND',
    publicDetail: 'The requested resource was not found.',
  });
}

export function exportNotReadyError(): AppError {
  return new AppError('Export is not ready', {
    statusCode: 409,
    code: 'EXP_NOT_READY',
    publicDetail: 'The export is still being generated.',
  });
}

export function exportExpiredError(): AppError {
  return new AppError('Export has expired', {
    statusCode: 410,
    code: 'EXP_EXPIRED',
    publicDetail: 'This export has expired and is no longer available.',
  });
}

export function exportFailedError(): AppError {
  return new AppError('Export generation failed', {
    statusCode: 409,
    code: 'EXP_FAILED',
    publicDetail: 'This export could not be generated. Please request a new export.',
  });
}

export function exportLinkInvalidError(): AppError {
  return new AppError('Invalid or expired export link', {
    statusCode: 403,
    code: 'EXP_LINK_INVALID',
    publicDetail: 'This download link is invalid or has expired.',
  });
}

export function exportScopeInvalidError(detail: string): AppError {
  return new AppError('Invalid export scope', {
    statusCode: 400,
    code: 'EXP_SCOPE_INVALID',
    publicDetail: detail,
  });
}

export function exportQueueUnavailableError(): AppError {
  return new AppError('Export queue unavailable', {
    statusCode: 503,
    code: 'EXP_QUEUE_UNAVAILABLE',
    publicDetail: 'Export generation is temporarily unavailable.',
  });
}

export function exportFileMissingError(): AppError {
  return new AppError('Export file missing', {
    statusCode: 410,
    code: 'EXP_FILE_MISSING',
    publicDetail: 'The export file is no longer available.',
  });
}

export function exportIdempotencyConflictError(): AppError {
  return new AppError('Idempotency key conflict', {
    statusCode: 409,
    code: 'EXP_IDEMPOTENCY_CONFLICT',
    publicDetail: 'This idempotency key was already used with a different export request.',
  });
}

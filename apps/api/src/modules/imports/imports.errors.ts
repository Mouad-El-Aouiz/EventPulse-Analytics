import { AppError } from '../../errors/app-error.js';

export function importNotFoundError(): AppError {
  return new AppError('Import not found', {
    statusCode: 404,
    code: 'IMP_NOT_FOUND',
    publicDetail: 'The requested resource was not found.',
  });
}

export function importDuplicateError(existingImportId: string): AppError {
  return new AppError('Identical import already exists', {
    statusCode: 409,
    code: 'IMP_DUPLICATE',
    publicDetail: `An identical import already exists (importId: ${existingImportId}).`,
  });
}

export function importUnsupportedMediaTypeError(): AppError {
  return new AppError('Unsupported upload media type', {
    statusCode: 415,
    code: 'IMP_UNSUPPORTED_MEDIA_TYPE',
    publicDetail: 'Imports must be uploaded as multipart/form-data with a CSV file.',
  });
}

export function importUnsupportedFormatError(): AppError {
  return new AppError('Unsupported import format', {
    statusCode: 415,
    code: 'IMP_UNSUPPORTED_FORMAT',
    publicDetail: 'Only CSV imports are supported. XLSX imports are not available yet.',
  });
}

export function importFileTooLargeError(): AppError {
  return new AppError('Import file too large', {
    statusCode: 413,
    code: 'IMP_FILE_TOO_LARGE',
    publicDetail: 'The uploaded file exceeds the allowed size.',
  });
}

export function importFileInvalidError(): AppError {
  return new AppError('Invalid import file', {
    statusCode: 400,
    code: 'IMP_FILE_INVALID',
    publicDetail: 'The uploaded file is not a valid UTF-8 CSV document.',
  });
}

export function importFieldMissingError(): AppError {
  return new AppError('Missing import field', {
    statusCode: 400,
    code: 'IMP_FIELD_MISSING',
    publicDetail: 'The upload must include a single "file" part and the required fields.',
  });
}

export function importEventRequiredError(): AppError {
  return new AppError('eventId is required for this import type', {
    statusCode: 400,
    code: 'IMP_EVENT_REQUIRED',
    publicDetail: 'An eventId is required for registrations, check-ins and payments imports.',
  });
}

export function importEventForbiddenError(): AppError {
  return new AppError('Event is outside the manageable scope', {
    statusCode: 403,
    code: 'IMP_EVENT_FORBIDDEN',
    publicDetail: 'Access is forbidden.',
  });
}

export function importQueueUnavailableError(): AppError {
  return new AppError('Import queue unavailable', {
    statusCode: 503,
    code: 'IMP_QUEUE_UNAVAILABLE',
    publicDetail: 'Import processing is temporarily unavailable.',
  });
}

export function importReportNotReadyError(): AppError {
  return new AppError('Import error report not available', {
    statusCode: 409,
    code: 'IMP_REPORT_NOT_READY',
    publicDetail: 'No error report is available for this import.',
  });
}

export function importRowsLimitError(): AppError {
  return new AppError('Import row limit exceeded', {
    statusCode: 422,
    code: 'IMP_ROWS_LIMIT_EXCEEDED',
    publicDetail: 'The file contains more rows than the allowed limit.',
  });
}

export function importStateInvalidError(): AppError {
  return new AppError('Import cannot be processed in its current state', {
    statusCode: 409,
    code: 'IMP_STATE_INVALID',
    publicDetail: 'The import is not in a processable state.',
  });
}

export function importHeaderInvalidError(): AppError {
  return new AppError('Invalid import header', {
    statusCode: 422,
    code: 'IMP_HEADER_INVALID',
    publicDetail: 'The CSV header does not match the expected columns for this import type.',
  });
}

export function importReportLinkInvalidError(): AppError {
  return new AppError('Invalid or expired report link', {
    statusCode: 403,
    code: 'IMP_REPORT_LINK_INVALID',
    publicDetail: 'This download link is invalid or has expired.',
  });
}

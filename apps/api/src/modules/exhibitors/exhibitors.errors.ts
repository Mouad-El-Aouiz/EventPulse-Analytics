import { AppError } from '../../errors/app-error.js';

export function exhibitorNotFoundError(): AppError {
  return new AppError('Exhibitor not found', {
    statusCode: 404,
    code: 'EXHIBITOR_NOT_FOUND',
    publicDetail: 'The exhibitor was not found.',
  });
}

export function boothNotFoundError(): AppError {
  return new AppError('Booth not found', {
    statusCode: 404,
    code: 'BOOTH_NOT_FOUND',
    publicDetail: 'The booth was not found.',
  });
}

export function boothReservationNotFoundError(): AppError {
  return new AppError('Booth reservation not found', {
    statusCode: 404,
    code: 'BOOTH_RESERVATION_NOT_FOUND',
    publicDetail: 'The booth reservation was not found.',
  });
}

export function boothCodeConflictError(): AppError {
  return new AppError('A booth already uses this code for the event', {
    statusCode: 409,
    code: 'BOOTH_CODE_CONFLICT',
    publicDetail: 'The booth code is already used for this event.',
  });
}

export function boothAlreadyReservedError(): AppError {
  return new AppError('The booth is already reserved', {
    statusCode: 409,
    code: 'EXH_BOOTH_ALREADY_RESERVED',
    publicDetail: 'The booth already has an active reservation.',
  });
}

export function boothUnavailableError(): AppError {
  return new AppError('The booth is unavailable', {
    statusCode: 409,
    code: 'EXH_BOOTH_UNAVAILABLE',
    publicDetail: 'An unavailable booth cannot be reserved.',
  });
}

export function boothInUseError(): AppError {
  return new AppError('The booth has active reservations', {
    statusCode: 409,
    code: 'EXH_BOOTH_IN_USE',
    publicDetail:
      'A booth with an active reservation must remain RESERVED. Release the reservation before changing its status or deleting the booth.',
  });
}

export function exhibitorInUseError(): AppError {
  return new AppError('The exhibitor has active reservations', {
    statusCode: 409,
    code: 'EXH_EXHIBITOR_IN_USE',
    publicDetail: 'Release the exhibitor active reservations before deleting it.',
  });
}

export function boothStatusReservedError(): AppError {
  return new AppError('A booth status cannot be manually set to RESERVED', {
    statusCode: 422,
    code: 'EXH_BOOTH_RESERVED_STATUS_INVALID',
    publicDetail: 'RESERVED is controlled by active booth reservations.',
  });
}

export function boothReservationAlreadyReleasedError(): AppError {
  return new AppError('The booth reservation is already released', {
    statusCode: 409,
    code: 'EXH_RESERVATION_ALREADY_RELEASED',
    publicDetail: 'The reservation is already released.',
  });
}

export function boothConcurrentModificationError(): AppError {
  return new AppError('The booth was modified concurrently', {
    statusCode: 409,
    code: 'EXH_BOOTH_CONCURRENT_MODIFICATION',
    publicDetail:
      'The booth changed while this request was being processed. Reload it and try again.',
  });
}

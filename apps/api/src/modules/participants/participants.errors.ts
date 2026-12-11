import { AppError } from '../../errors/app-error.js';

const NOT_FOUND_DETAIL = 'The requested resource was not found.';

export function participantNotFoundError(): AppError {
  return new AppError('Participant not found', {
    statusCode: 404,
    code: 'PARTICIPANT_NOT_FOUND',
    publicDetail: NOT_FOUND_DETAIL,
  });
}

export function participantEventRequiredError(): AppError {
  return new AppError('eventId is required for event managers', {
    statusCode: 400,
    code: 'PARTICIPANT_EVENT_REQUIRED',
    publicDetail: 'An eventId is required to access participant data as an event manager.',
  });
}

export function participantMergeInvalidError(reason: string): AppError {
  return new AppError(`Participant merge rejected: ${reason}`, {
    statusCode: 422,
    code: 'PARTICIPANT_MERGE_INVALID',
    publicDetail: 'The participants cannot be merged.',
  });
}

export function participantMergeBlockedError(): AppError {
  return new AppError('Participant merge blocked by immutable check-in history', {
    statusCode: 409,
    code: 'PARTICIPANT_MERGE_BLOCKED',
    publicDetail: 'A participant with immutable check-in history cannot be merged.',
  });
}

export function participantMergeFinancialHistoryError(): AppError {
  return new AppError('Participant merge blocked by financial history', {
    statusCode: 409,
    code: 'PARTICIPANT_MERGE_FINANCIAL_HISTORY',
    publicDetail: 'A participant with transactions or refunds cannot be merged.',
  });
}

export function participantMergeConflictError(): AppError {
  return new AppError('Participant merge blocked by a registration conflict', {
    statusCode: 409,
    code: 'PARTICIPANT_MERGE_REGISTRATION_CONFLICT',
    publicDetail:
      'A source registration conflicts with an existing active registration for the target participant.',
  });
}

export function participantMergeConcurrentModificationError(): AppError {
  return new AppError('Participant merge conflicted with a concurrent modification', {
    statusCode: 409,
    code: 'PARTICIPANT_MERGE_CONCURRENT_MODIFICATION',
    publicDetail:
      'The participants or their history changed while the merge was in progress. Please retry.',
  });
}

export function participantErasureBlockedError(): AppError {
  return new AppError('Participant erasure blocked by financial references', {
    statusCode: 409,
    code: 'PARTICIPANT_ERASURE_BLOCKED',
    publicDetail: 'The participant is referenced by a transaction or refund and cannot be erased.',
  });
}

export const MIN_PAGE_LIMIT = 1;
export const MAX_PAGE_LIMIT = 100;

export interface CursorPaginationInput {
  limit: number;
  nextCursor: string | null;
}

export interface CursorPaginationMeta {
  limit: number;
  hasMore: boolean;
  nextCursor: string | null;
}

function assertPageLimit(limit: number): void {
  if (!Number.isInteger(limit) || limit < MIN_PAGE_LIMIT || limit > MAX_PAGE_LIMIT) {
    throw new RangeError(
      `limit must be an integer between ${MIN_PAGE_LIMIT} and ${MAX_PAGE_LIMIT}.`,
    );
  }
}

export function createCursorPaginationMeta({
  limit,
  nextCursor,
}: CursorPaginationInput): CursorPaginationMeta {
  assertPageLimit(limit);

  if (nextCursor !== null && nextCursor.length === 0) {
    throw new TypeError('nextCursor must be null or a non-empty string.');
  }

  return {
    limit,
    hasMore: nextCursor !== null,
    nextCursor,
  };
}

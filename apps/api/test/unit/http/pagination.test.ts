import { describe, expect, it } from 'vitest';
import { createCursorPaginationMeta } from '../../../src/http/pagination.js';

describe('createCursorPaginationMeta', () => {
  it('derives hasMore from a non-null cursor', () => {
    expect(createCursorPaginationMeta({ limit: 25, nextCursor: 'opaque-cursor' })).toEqual({
      limit: 25,
      hasMore: true,
      nextCursor: 'opaque-cursor',
    });
  });

  it('marks the final page when the cursor is null', () => {
    expect(createCursorPaginationMeta({ limit: 100, nextCursor: null })).toEqual({
      limit: 100,
      hasMore: false,
      nextCursor: null,
    });
  });

  it.each([0, 101, 1.5, Number.NaN])('rejects an invalid limit value: %s', (limit) => {
    expect(() => createCursorPaginationMeta({ limit, nextCursor: null })).toThrow(RangeError);
  });

  it('rejects an empty cursor', () => {
    expect(() => createCursorPaginationMeta({ limit: 25, nextCursor: '' })).toThrow(TypeError);
  });
});

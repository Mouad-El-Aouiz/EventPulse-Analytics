import { describe, expect, it } from 'vitest';
import {
  MANUAL_TRANSACTION_TRANSITIONS,
  canManuallyTransitionTransaction,
} from './transactions.types';

describe('manual transaction transitions', () => {
  it('limits manual updates to pending transactions', () => {
    expect(MANUAL_TRANSACTION_TRANSITIONS).toEqual({
      PENDING: ['PAID', 'FAILED', 'CANCELLED'],
    });
    expect(canManuallyTransitionTransaction('PENDING')).toBe(true);
    expect(canManuallyTransitionTransaction('PAID')).toBe(false);
    expect(canManuallyTransitionTransaction('PARTIALLY_REFUNDED')).toBe(false);
    expect(canManuallyTransitionTransaction('REFUNDED')).toBe(false);
  });
});

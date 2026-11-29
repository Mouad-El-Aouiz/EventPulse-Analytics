import { describe, expect, it } from 'vitest';
import { buildRefundPayload, validateRefundForm } from './payments-validation';

describe('refund form validation', () => {
  it('requires a positive amount with at most two decimals', () => {
    expect(validateRefundForm({ amount: '', reason: '' }).amount).toBeDefined();
    expect(validateRefundForm({ amount: '0', reason: '' }).amount).toBeDefined();
    expect(validateRefundForm({ amount: '-5', reason: '' }).amount).toBeDefined();
    expect(validateRefundForm({ amount: '10.123', reason: '' }).amount).toBeDefined();
    expect(validateRefundForm({ amount: '10.12', reason: '' }).amount).toBeUndefined();
  });

  it('accepts a comma decimal separator at validation time', () => {
    expect(validateRefundForm({ amount: '10,50', reason: '' }).amount).toBeUndefined();
  });

  it('limits the reason to 255 characters', () => {
    expect(validateRefundForm({ amount: '10', reason: 'x'.repeat(256) }).reason).toBeDefined();
    expect(validateRefundForm({ amount: '10', reason: 'x'.repeat(255) }).reason).toBeUndefined();
  });

  it('builds the payload with an optional trimmed reason', () => {
    expect(buildRefundPayload({ amount: ' 10,50 ', reason: '  ' })).toEqual({
      amount: '10.50',
    });
    expect(buildRefundPayload({ amount: '10', reason: ' Geste commercial ' })).toEqual({
      amount: '10',
      reason: 'Geste commercial',
    });
  });
});

import { describe, expect, it } from 'vitest';
import { buildExportPayload, createExportIdempotencyKey } from './reports-validation';

const BASE_DRAFT = {
  reportType: 'FINANCIAL' as const,
  format: 'CSV' as const,
  eventIds: [] as string[],
  eventType: '' as const,
  eventStatuses: [] as [],
  mode: '' as const,
  from: '',
  to: '',
};

describe('export validation', () => {
  it('builds a minimal payload with an empty parameter object', () => {
    const result = buildExportPayload(BASE_DRAFT);

    expect(result.error).toBeNull();
    expect(result.payload).toEqual({
      reportType: 'FINANCIAL',
      format: 'CSV',
      parameters: {},
    });
  });

  it('requires at least two events for an inter-event comparison', () => {
    expect(
      buildExportPayload({
        ...BASE_DRAFT,
        reportType: 'EVENT_COMPARISON',
        eventIds: ['event-1'],
      }),
    ).toEqual({
      payload: null,
      error: 'La comparaison inter-événements nécessite au moins deux événements.',
    });

    const valid = buildExportPayload({
      ...BASE_DRAFT,
      reportType: 'EVENT_COMPARISON',
      eventIds: ['event-1', 'event-2'],
    });

    expect(valid.error).toBeNull();
    expect(valid.payload?.parameters.eventIds).toEqual(['event-1', 'event-2']);
  });

  it('rejects an incomplete or inverted period and converts a valid one', () => {
    expect(buildExportPayload({ ...BASE_DRAFT, from: '2026-01-01' })).toEqual({
      payload: null,
      error: 'Renseignez les deux dates de période, ou laissez-les vides.',
    });

    expect(buildExportPayload({ ...BASE_DRAFT, from: '2026-02-01', to: '2026-01-01' })).toEqual({
      payload: null,
      error: 'La date de début doit précéder la date de fin.',
    });

    const valid = buildExportPayload({
      ...BASE_DRAFT,
      from: '2026-01-01',
      to: '2026-01-31',
    });

    expect(valid.payload?.parameters).toEqual({
      from: '2026-01-01T00:00:00.000Z',
      to: '2026-02-01T00:00:00.000Z',
    });
  });

  it('carries scope filters and enforces the backend event limit', () => {
    const result = buildExportPayload({
      ...BASE_DRAFT,
      eventIds: ['event-1'],
      eventType: 'CONFERENCE',
      eventStatuses: ['COMPLETED', 'ARCHIVED'],
      mode: 'historical',
    });

    expect(result.payload?.parameters).toEqual({
      eventIds: ['event-1'],
      eventType: 'CONFERENCE',
      eventStatuses: ['COMPLETED', 'ARCHIVED'],
      mode: 'historical',
    });

    const tooMany = buildExportPayload({
      ...BASE_DRAFT,
      eventIds: Array.from({ length: 51 }, (_, index) => `event-${index}`),
    });

    expect(tooMany).toEqual({
      payload: null,
      error: 'Sélectionnez au maximum 50 événements.',
    });
  });

  it('generates non-empty idempotency keys', () => {
    const first = createExportIdempotencyKey();
    const second = createExportIdempotencyKey();

    expect(first.length).toBeGreaterThan(0);
    expect(second.length).toBeGreaterThan(0);
    expect(first).not.toBe(second);
  });
});

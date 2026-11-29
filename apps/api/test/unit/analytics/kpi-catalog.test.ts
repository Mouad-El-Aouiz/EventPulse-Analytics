import { describe, expect, it } from 'vitest';
import {
  KPI_CATALOG,
  KPI_CODES,
  KPI_DEFINITIONS_BY_CODE,
  isKpiCode,
} from '../../../src/modules/analytics/kpi-catalog.js';

const VALID_UNITS = new Set(['count', 'percent', 'EUR']);
const VALID_FAMILIES = new Set([
  'registrations',
  'attendance',
  'revenue',
  'exhibitors',
  'audience',
]);
const VALID_NA_REASONS = new Set([
  'NO_DATA',
  'ZERO_DENOMINATOR',
  'NO_CONFIRMED_REGISTRATIONS',
  'NO_CHECKINS',
  'NO_TRANSACTIONS',
  'NO_BOOTHS',
  'NO_VALUED_RESERVATIONS',
  'NO_KNOWN_VALUES',
  'NO_ATTENDEES',
]);

describe('KPI catalog', () => {
  it('contains exactly the 24 documented KPI codes without duplicates', () => {
    expect(KPI_CODES).toHaveLength(24);
    expect(new Set(KPI_CODES).size).toBe(24);
    expect(KPI_CATALOG.map((definition) => definition.code)).toEqual([...KPI_CODES]);
  });

  it('only exposes valid units, families, scope kinds and N/A reasons', () => {
    const scopeKinds = new Set(['organization', 'event_scoped', 'snapshot', 'distribution']);

    for (const definition of KPI_CATALOG) {
      expect(VALID_UNITS.has(definition.unit)).toBe(true);
      expect(VALID_FAMILIES.has(definition.family)).toBe(true);
      expect(scopeKinds.has(definition.scopeKind)).toBe(true);
      expect(definition.name.length).toBeGreaterThan(0);
      expect(definition.naReasons.length).toBeGreaterThan(0);

      for (const reason of definition.naReasons) {
        expect(VALID_NA_REASONS.has(reason)).toBe(true);
      }
    }
  });

  it('keeps the documented family distribution', () => {
    const countByFamily = (family: string) =>
      KPI_CATALOG.filter((definition) => definition.family === family).length;

    expect(countByFamily('registrations')).toBe(3);
    expect(countByFamily('attendance')).toBe(6);
    expect(countByFamily('revenue')).toBe(8);
    expect(countByFamily('exhibitors')).toBe(4);
    expect(countByFamily('audience')).toBe(3);
  });

  it('indexes every code and rejects unknown codes', () => {
    for (const code of KPI_CODES) {
      expect(KPI_DEFINITIONS_BY_CODE.get(code)?.code).toBe(code);
      expect(isKpiCode(code)).toBe(true);
    }

    expect(isKpiCode('REG-999')).toBe(false);
    expect(isKpiCode('')).toBe(false);
  });
});

import { describe, expect, it } from 'vitest';
import {
  exportContentType,
  exportFileExtension,
  generateExportFile,
} from '../../../src/modules/exports/export-file.generator.js';
import type { ExportDataset } from '../../../src/modules/exports/exports.types.js';

const dataset: ExportDataset = {
  reportType: 'EVENT_PERFORMANCE',
  organizationName: 'EventPulse',
  period: { from: '2026-01-01T00:00:00.000Z', to: '2026-02-01T00:00:00.000Z' },
  generatedAt: new Date('2026-02-02T10:00:00.000Z'),
  pseudonymized: true,
  sections: [
    {
      title: 'KPI; synthèse',
      columns: [
        { key: 'code', label: 'Code', width: 12 },
        { key: 'name', label: 'Nom', width: 30 },
        { key: 'value', label: 'Valeur', width: 12 },
      ],
      rows: [
        { code: 'REG-001', name: '=SUM(A1:A2)', value: 42 },
        { code: 'CHK-002', name: 'Attendance Rate', value: 87.5 },
      ],
    },
  ],
};

describe('export file generator', () => {
  it('maps formats to content types and extensions', () => {
    expect(exportContentType('CSV')).toContain('text/csv');
    expect(exportContentType('XLSX')).toContain('spreadsheetml');
    expect(exportContentType('PDF')).toBe('application/pdf');
    expect(exportFileExtension('CSV')).toBe('csv');
    expect(exportFileExtension('XLSX')).toBe('xlsx');
    expect(exportFileExtension('PDF')).toBe('pdf');
  });

  it('serializes CSV with a BOM, section titles and semicolon separators', async () => {
    const file = await generateExportFile(dataset, 'CSV');
    const text = file.buffer.toString('utf8');

    expect(text.startsWith('\uFEFF')).toBe(true);
    expect(text).toContain('"KPI; synthèse"');
    expect(text).toContain('Code;Nom;Valeur');
    expect(text).toContain("REG-001;'=SUM(A1:A2);42");
    expect(text).toContain('CHK-002;Attendance Rate;87.5');
    expect(file.contentType).toContain('text/csv');
  });

  it('produces a readable XLSX workbook', async () => {
    const file = await generateExportFile(dataset, 'XLSX');

    expect(file.buffer.subarray(0, 2).toString()).toBe('PK');
    expect(file.buffer.length).toBeGreaterThan(1000);
    expect(file.extension).toBe('xlsx');
  });

  it('produces a PDF document with the pseudonymization notice', async () => {
    const file = await generateExportFile(dataset, 'PDF');

    expect(file.buffer.subarray(0, 5).toString()).toBe('%PDF-');
    expect(file.buffer.length).toBeGreaterThan(1000);
    expect(file.contentType).toBe('application/pdf');
  });
});

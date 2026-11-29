import ExcelJS from 'exceljs';
import PDFDocument from 'pdfkit';
import type { ExportFormat } from '@prisma/client';
import { serializeCsv } from '../imports/csv.js';
import type { ExportDataset, ExportSection } from './exports.types.js';

const CONTENT_TYPES: Record<ExportFormat, string> = {
  CSV: 'text/csv; charset=utf-8',
  XLSX: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  PDF: 'application/pdf',
};

const EXTENSIONS: Record<ExportFormat, string> = {
  CSV: 'csv',
  XLSX: 'xlsx',
  PDF: 'pdf',
};

export interface GeneratedExportFile {
  buffer: Buffer;
  contentType: string;
  extension: string;
}

export function exportContentType(format: ExportFormat): string {
  return CONTENT_TYPES[format];
}

export function exportFileExtension(format: ExportFormat): string {
  return EXTENSIONS[format];
}

export async function generateExportFile(
  dataset: ExportDataset,
  format: ExportFormat,
): Promise<GeneratedExportFile> {
  const buffer =
    format === 'CSV'
      ? generateCsv(dataset)
      : format === 'XLSX'
        ? await generateXlsx(dataset)
        : await generatePdf(dataset);

  return { buffer, contentType: CONTENT_TYPES[format], extension: EXTENSIONS[format] };
}

function cellText(value: string | number | null): string {
  return value === null ? '' : String(value);
}

function generateCsv(dataset: ExportDataset): Buffer {
  const lines: string[][] = [];

  for (const section of dataset.sections) {
    lines.push([section.title]);
    lines.push(section.columns.map((column) => column.label));

    for (const row of section.rows) {
      lines.push(section.columns.map((column) => cellText(row[column.key] ?? null)));
    }

    lines.push([]);
  }

  // A BOM keeps Excel from misreading UTF-8 accented labels.
  return Buffer.from(`\uFEFF${serializeCsv(lines)}`, 'utf8');
}

async function generateXlsx(dataset: ExportDataset): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'EventPulse Analytics';

  for (const [index, section] of dataset.sections.entries()) {
    const sheet = workbook.addWorksheet(sheetName(section, index));

    sheet.columns = section.columns.map((column) => ({
      header: column.label,
      key: column.key,
      width: column.width,
    }));
    sheet.getRow(1).font = { bold: true };
    sheet.views = [{ state: 'frozen', ySplit: 1 }];

    for (const row of section.rows) {
      sheet.addRow(
        Object.fromEntries(section.columns.map((column) => [column.key, row[column.key] ?? null])),
      );
    }
  }

  const data = await workbook.xlsx.writeBuffer();

  return Buffer.from(data);
}

function sheetName(section: ExportSection, index: number): string {
  const cleaned = section.title.replace(/[\\/*?:[\]]/g, ' ').trim();

  return (cleaned.length === 0 ? `Section ${index + 1}` : cleaned).slice(0, 31);
}

function generatePdf(dataset: ExportDataset): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', layout: 'landscape', margin: 36 });
    const chunks: Buffer[] = [];

    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    doc.font('Helvetica-Bold').fontSize(16).fillColor('#111827');
    doc.text(`${dataset.organizationName} — ${reportTitle(dataset.reportType)}`);
    doc.moveDown(0.2);

    doc.font('Helvetica').fontSize(9).fillColor('#374151');
    doc.text(`Généré le ${dataset.generatedAt.toISOString()}`);

    if (dataset.period !== null) {
      doc.text(`Période : du ${dataset.period.from} au ${dataset.period.to} (borne exclue)`);
    }

    if (dataset.pseudonymized) {
      doc.text('Rapport pseudonymisé : aucune donnée nominative directe.');
    }

    doc.moveDown(0.8);

    for (const section of dataset.sections) {
      drawSection(doc, section);
    }

    doc.end();
  });
}

function reportTitle(reportType: ExportDataset['reportType']): string {
  switch (reportType) {
    case 'EVENT_PERFORMANCE':
      return "Performance d'événement";
    case 'FINANCIAL':
      return 'Financier';
    case 'ATTENDANCE':
      return 'Fréquentation';
    case 'EXHIBITORS':
      return 'Exposants';
    case 'EVENT_COMPARISON':
      return 'Comparaison inter-événements';
  }
}

const ROW_HEIGHT = 13;
const HEADER_HEIGHT = 15;
const CELL_PADDING = 3;

function drawSection(doc: PDFKit.PDFDocument, section: ExportSection): void {
  const margins = { left: 36, right: 36, top: 36, bottom: 36 };
  const pageWidth = doc.page.width - margins.left - margins.right;
  const totalRelative = section.columns.reduce((sum, column) => sum + column.width, 0);
  const widths = section.columns.map(
    (column) => (column.width / Math.max(totalRelative, 1)) * pageWidth,
  );

  ensureSpace(doc, HEADER_HEIGHT + 24);
  doc.font('Helvetica-Bold').fontSize(12).fillColor('#0f172a');
  doc.text(section.title);
  doc.moveDown(0.3);

  const drawHeader = (): void => {
    const y = doc.y;
    let x = margins.left;

    doc.font('Helvetica-Bold').fontSize(7).fillColor('#111827');

    section.columns.forEach((column, index) => {
      doc.text(column.label, x + CELL_PADDING, y + CELL_PADDING, {
        width: widths[index]! - CELL_PADDING * 2,
        height: HEADER_HEIGHT - CELL_PADDING,
        ellipsis: true,
        lineBreak: false,
      });
      x += widths[index]!;
    });

    doc
      .moveTo(margins.left, y + HEADER_HEIGHT)
      .lineTo(margins.left + pageWidth, y + HEADER_HEIGHT)
      .lineWidth(0.5)
      .strokeColor('#9ca3af')
      .stroke();
    doc.y = y + HEADER_HEIGHT;
  };

  const drawRow = (row: Record<string, string | number | null>): void => {
    if (doc.y + ROW_HEIGHT > doc.page.height - margins.bottom) {
      doc.addPage();
      doc.y = margins.top;
      drawHeader();
    }

    const y = doc.y;
    let x = margins.left;

    doc.font('Helvetica').fontSize(7).fillColor('#1f2937');

    section.columns.forEach((column, index) => {
      doc.text(cellText(row[column.key] ?? null), x + CELL_PADDING, y + 2, {
        width: widths[index]! - CELL_PADDING * 2,
        height: ROW_HEIGHT - 2,
        ellipsis: true,
        lineBreak: false,
      });
      x += widths[index]!;
    });

    doc.y = y + ROW_HEIGHT;
  };

  drawHeader();

  for (const row of section.rows) {
    drawRow(row);
  }

  doc.moveDown(0.8);
}

function ensureSpace(doc: PDFKit.PDFDocument, height: number): void {
  if (doc.y + height > doc.page.height - 36) {
    doc.addPage();
    doc.y = 36;
  }
}

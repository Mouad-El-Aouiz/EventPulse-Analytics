import { dateInputsToPeriod } from '@/lib/format/dates';
import type { EventStatus, EventType, ExportFormat, ReportType } from '@/types/domain';
import type { CreateExportPayload, ExportParametersView, ReportMode } from '../reports.types';

const MAX_EVENT_FILTERS = 50;

export interface ExportDraft {
  reportType: ReportType | '';
  format: ExportFormat | '';
  eventIds: string[];
  eventType: EventType | '';
  eventStatuses: EventStatus[];
  mode: ReportMode | '';
  from: string;
  to: string;
}

export type ExportBuildResult =
  { payload: CreateExportPayload; error: null } | { payload: null; error: string };

function validatePeriod(from: string, to: string): { from: string; to: string } | null | string {
  if (from === '' && to === '') {
    return null;
  }

  if (from === '' || to === '') {
    return 'Renseignez les deux dates de période, ou laissez-les vides.';
  }

  const period = dateInputsToPeriod(from, to);

  return period === null ? 'La date de début doit précéder la date de fin.' : period;
}

export function buildExportPayload(draft: ExportDraft): ExportBuildResult {
  if (draft.reportType === '') {
    return { payload: null, error: 'Sélectionnez un type de rapport.' };
  }

  if (draft.format === '') {
    return { payload: null, error: 'Sélectionnez un format d’export.' };
  }

  if (draft.eventIds.length > MAX_EVENT_FILTERS) {
    return {
      payload: null,
      error: `Sélectionnez au maximum ${MAX_EVENT_FILTERS} événements.`,
    };
  }

  if (draft.reportType === 'EVENT_COMPARISON' && draft.eventIds.length < 2) {
    return {
      payload: null,
      error: 'La comparaison inter-événements nécessite au moins deux événements.',
    };
  }

  const period = validatePeriod(draft.from, draft.to);

  if (typeof period === 'string') {
    return { payload: null, error: period };
  }

  const parameters: ExportParametersView = {};

  if (draft.eventIds.length > 0) {
    parameters.eventIds = draft.eventIds;
  }

  if (draft.eventType !== '') {
    parameters.eventType = draft.eventType;
  }

  if (draft.eventStatuses.length > 0) {
    parameters.eventStatuses = draft.eventStatuses;
  }

  if (draft.mode !== '') {
    parameters.mode = draft.mode;
  }

  if (period !== null) {
    parameters.from = period.from;
    parameters.to = period.to;
  }

  return {
    payload: { reportType: draft.reportType, format: draft.format, parameters },
    error: null,
  };
}

export function createExportIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }

  return `export-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export { MAX_EVENT_FILTERS };

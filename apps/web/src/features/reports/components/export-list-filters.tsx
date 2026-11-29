import { Filter } from 'lucide-react';
import { Select } from '@/components/ui/select';
import { EXPORT_STATUS_LABELS, REPORT_TYPE_LABELS } from '@/lib/labels';
import type { ExportStatus, ReportType } from '@/types/domain';
import type { ExportListFilters } from '../utils/reports-filters';
import { EXPORT_STATUSES_REPORT, REPORT_TYPES } from '../utils/report-values';

export function ExportListFiltersForm({
  filters,
  onChange,
  onReset,
}: {
  filters: ExportListFilters;
  onChange: (filters: ExportListFilters) => void;
  onReset: () => void;
}) {
  const hasFilters = filters.reportType !== '' || filters.status !== '';

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4 shadow-sm sm:flex-row sm:flex-wrap sm:items-end">
      <div className="flex items-center gap-2 text-sm font-medium text-foreground sm:mr-2">
        <Filter aria-hidden="true" className="size-4 text-muted-foreground" />
        Filtres
      </div>

      <div>
        <label
          htmlFor="exports-report-type"
          className="mb-1 block text-xs font-medium text-muted-foreground"
        >
          Rapport
        </label>
        <Select
          id="exports-report-type"
          value={filters.reportType}
          onChange={(event) =>
            onChange({
              ...filters,
              reportType: event.target.value as ReportType | '',
            })
          }
        >
          <option value="">Tous les rapports</option>
          {REPORT_TYPES.map((reportType) => (
            <option key={reportType} value={reportType}>
              {REPORT_TYPE_LABELS[reportType]}
            </option>
          ))}
        </Select>
      </div>

      <div>
        <label
          htmlFor="exports-status"
          className="mb-1 block text-xs font-medium text-muted-foreground"
        >
          Statut
        </label>
        <Select
          id="exports-status"
          value={filters.status}
          onChange={(event) =>
            onChange({
              ...filters,
              status: event.target.value as ExportStatus | '',
            })
          }
        >
          <option value="">Tous les statuts</option>
          {EXPORT_STATUSES_REPORT.map((status) => (
            <option key={status} value={status}>
              {EXPORT_STATUS_LABELS[status]}
            </option>
          ))}
        </Select>
      </div>

      {hasFilters ? (
        <button
          type="button"
          className="h-10 text-sm font-medium text-brand-700 underline-offset-4 hover:underline"
          onClick={onReset}
        >
          Réinitialiser
        </button>
      ) : null}
    </div>
  );
}

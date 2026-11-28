import type { Role } from '@prisma/client';
import type { AnalyticsFacade } from '../analytics/analytics.facade.js';
import {
  EVENT_ANALYTICS_KPIS,
  EXHIBITOR_KPIS,
  REVENUE_KPIS,
} from '../analytics/analytics.facade.js';
import type {
  AnalyticsRequest,
  AnalyticsResponse,
  KpiResult,
} from '../analytics/analytics.types.js';
import type {
  ExportColumn,
  ExportDataset,
  ExportSection,
  FrozenExportParameters,
} from './exports.types.js';

const ATTENDANCE_CODES = [
  'REG-001',
  'PAR-002',
  'CHK-001',
  'CHK-002',
  'CHK-003',
  'CHK-004',
  'CHK-005',
] as const;

const KPI_COLUMNS: readonly ExportColumn[] = [
  { key: 'code', label: 'KPI', width: 10 },
  { key: 'name', label: 'Nom', width: 32 },
  { key: 'value', label: 'Valeur', width: 14 },
  { key: 'unit', label: 'Unité', width: 9 },
  { key: 'status', label: 'Statut', width: 8 },
  { key: 'reason', label: 'Motif N/A', width: 24 },
  { key: 'breakdown_key', label: 'Répartition', width: 24 },
  { key: 'count', label: 'Nombre', width: 10 },
  { key: 'percent', label: 'Pourcentage', width: 12 },
  { key: 'amount', label: 'Montant EUR', width: 13 },
  { key: 'comparison_value', label: 'Valeur précédente', width: 16 },
  { key: 'comparison_delta', label: 'Variation %', width: 12 },
];

export interface ExportDatasetContext {
  organizationId: string;
  organizationName: string;
  role: Role;
  membershipId: string;
  reportType: ExportDataset['reportType'];
  parameters: FrozenExportParameters;
  generatedAt: Date;
}

export class ExportDatasetProvider {
  constructor(private readonly facade: AnalyticsFacade) {}

  async build(context: ExportDatasetContext): Promise<ExportDataset> {
    const request = toAnalyticsRequest(context.parameters);
    const sections = await this.sections(context, request);

    return {
      reportType: context.reportType,
      organizationName: context.organizationName,
      period: toPeriodView(context.parameters),
      generatedAt: context.generatedAt,
      pseudonymized: context.role === 'ANALYST' || context.role === 'EVENT_MANAGER',
      sections,
    };
  }

  private async sections(
    context: ExportDatasetContext,
    request: AnalyticsRequest,
  ): Promise<ExportSection[]> {
    const principal = {
      organizationId: context.organizationId,
      membershipId: context.membershipId,
      role: context.role,
    };

    switch (context.reportType) {
      case 'EVENT_PERFORMANCE': {
        if (request.eventIds === undefined || request.eventIds.length === 0) {
          const response = await this.facade.advanced(principal, request, EVENT_ANALYTICS_KPIS);

          return [kpiSection("Performance d'événement — tous événements", response)];
        }

        const sections: ExportSection[] = [];

        for (const eventId of request.eventIds) {
          const response = await this.facade.event(principal, eventId, {
            ...request,
            eventIds: [eventId],
          });

          sections.push(kpiSection(`Événement — ${response.event.name}`, response));
        }

        if (request.eventIds.length > 1) {
          const aggregate = await this.facade.advanced(principal, request, EVENT_ANALYTICS_KPIS);

          sections.push(kpiSection('Tous les événements sélectionnés', aggregate));
        }

        return sections;
      }

      case 'FINANCIAL': {
        const response = await this.facade.advanced(principal, request, REVENUE_KPIS);

        return [kpiSection('Financier', response)];
      }

      case 'ATTENDANCE': {
        const response = await this.facade.advanced(principal, request, ATTENDANCE_CODES);

        return [kpiSection('Fréquentation', response)];
      }

      case 'EXHIBITORS': {
        const response = await this.facade.advanced(principal, request, EXHIBITOR_KPIS);

        return [kpiSection('Exposants', response)];
      }

      case 'EVENT_COMPARISON': {
        const comparison = await this.facade.compare(principal, request);
        const sections: ExportSection[] = comparison.events.map((entry) =>
          kpiSection(`Événement — ${entry.event.name}`, { ...comparison, kpis: entry.kpis }),
        );

        sections.push(
          kpiSection('Agrégat des événements comparés', {
            ...comparison,
            kpis: comparison.kpis,
          }),
        );

        return sections;
      }
    }
  }
}

function kpiSection(title: string, response: AnalyticsResponse): ExportSection {
  return {
    title,
    columns: KPI_COLUMNS,
    rows: response.kpis.flatMap(kpiRows),
  };
}

function kpiRows(kpi: KpiResult): Array<Record<string, string | number | null>> {
  const base: Record<string, string | number | null> = {
    code: kpi.code,
    name: kpi.name,
    value: kpi.value,
    unit: kpi.unit,
    status: kpi.status,
    reason: kpi.reason ?? null,
    breakdown_key: null,
    count: null,
    percent: null,
    amount: null,
    comparison_value: kpi.comparison?.value ?? null,
    comparison_delta: kpi.comparison?.delta ?? null,
  };

  if (kpi.breakdown === undefined) {
    return [base];
  }

  return [
    base,
    ...kpi.breakdown.map((item) => ({
      ...base,
      value: null,
      breakdown_key: item.label,
      count: item.count,
      percent: item.percent,
      amount: item.amount ?? null,
      comparison_value: null,
      comparison_delta: null,
    })),
  ];
}

function toAnalyticsRequest(parameters: FrozenExportParameters): AnalyticsRequest {
  return {
    eventIds: parameters.eventIds,
    eventType: parameters.eventType,
    mode: parameters.mode,
    eventStatuses: parameters.eventStatuses,
    from: parameters.from === undefined ? undefined : new Date(parameters.from),
    to: parameters.to === undefined ? undefined : new Date(parameters.to),
    geoLevel: parameters.geoLevel,
  };
}

function toPeriodView(parameters: FrozenExportParameters): ExportDataset['period'] {
  if (parameters.from === undefined || parameters.to === undefined) {
    return null;
  }

  return { from: parameters.from, to: parameters.to };
}

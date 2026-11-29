import type { AnalyticsResponse } from '@/features/overview/overview.types';
import { KpiGrid } from '@/features/overview/components/kpi-grid';
import { KpiGridSkeleton, SectionError } from '@/features/overview/components/overview-states';

export function AnalyticsKpiSection({
  data,
  isPending,
  isError,
  errorMessage,
  isFetching,
  onRetry,
  heading = 'Indicateurs analytiques',
}: {
  data: AnalyticsResponse | undefined;
  isPending: boolean;
  isError: boolean;
  errorMessage: string;
  isFetching: boolean;
  onRetry: () => void;
  heading?: string;
}) {
  if (isError) {
    return (
      <SectionError
        title={`${heading} indisponibles`}
        message={errorMessage}
        isRetrying={isFetching}
        onRetry={onRetry}
      />
    );
  }

  if (isPending || data === undefined) {
    return <KpiGridSkeleton />;
  }

  return (
    <section aria-label={heading}>
      <KpiGrid kpis={data.kpis} />
    </section>
  );
}

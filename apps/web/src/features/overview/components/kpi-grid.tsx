import type { KpiResult } from '../overview.types';
import { KpiCard } from './kpi-card';
import { EmptySection } from './overview-states';

interface KpiGridProps {
  kpis: KpiResult[];
}

export function KpiGrid({ kpis }: KpiGridProps) {
  if (kpis.length === 0) {
    return (
      <EmptySection
        title="Aucun indicateur disponible"
        description="L’API n’a retourné aucun indicateur pour cette organisation et cette période."
      />
    );
  }

  return (
    <section aria-labelledby="overview-kpis-title">
      <h2 id="overview-kpis-title" className="sr-only">
        Indicateurs clés
      </h2>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map((kpi) => (
          <KpiCard key={kpi.code} kpi={kpi} />
        ))}
      </div>
    </section>
  );
}

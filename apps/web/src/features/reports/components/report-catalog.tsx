import { FileSpreadsheet, FileText } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { EXPORT_FORMAT_LABELS } from '@/lib/labels';
import type { ReportCatalogEntry } from '../reports.types';

export function ReportCatalog({ entries }: { entries: ReportCatalogEntry[] }) {
  return (
    <section aria-labelledby="report-catalog-title" className="space-y-3">
      <div>
        <h2 id="report-catalog-title" className="text-base font-semibold text-foreground">
          Rapports disponibles
        </h2>
        <p className="mt-1 text-sm leading-5 text-muted-foreground">
          Catalogue exposé par l’API. Les formats affichés sont ceux réellement supportés par le
          backend pour chaque rapport.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {entries.map((entry) => (
          <article
            key={entry.code}
            className="flex flex-col rounded-xl border border-border bg-card p-5 shadow-sm"
          >
            <div className="flex items-start gap-3">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-brand-100 text-brand-700">
                <FileText aria-hidden="true" className="size-4" />
              </span>
              <div className="min-w-0">
                <h3 className="text-sm font-semibold text-foreground">{entry.name}</h3>
                <p className="mt-1 text-xs leading-5 text-muted-foreground">{entry.description}</p>
              </div>
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <span className="text-xs text-muted-foreground">Formats :</span>
              {entry.formats.map((format) => (
                <Badge key={format} tone="muted" withDot={false}>
                  {EXPORT_FORMAT_LABELS[format]}
                </Badge>
              ))}
            </div>
            <a
              href="#report-generation"
              className="mt-4 inline-flex w-fit items-center gap-1.5 text-xs font-medium text-brand-700 underline-offset-4 hover:underline"
            >
              <FileSpreadsheet aria-hidden="true" className="size-3.5" />
              Configurer cet export
            </a>
          </article>
        ))}
      </div>
    </section>
  );
}

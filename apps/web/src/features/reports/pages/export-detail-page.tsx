import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Clock, Download, FileDown, RefreshCw, ShieldCheck } from 'lucide-react';
import { PageHeader } from '@/components/layout/page-header';
import { EmptyState, ErrorState, PanelSkeleton } from '@/components/feedback/states';
import { ExportStatusBadge } from '@/components/domain/status-badges';
import { Button } from '@/components/ui/button';
import { LinkButton } from '@/components/ui/link-button';
import { useEventOptionsQuery } from '@/features/events/hooks/use-events';
import { formatDateTime, formatFileSize } from '@/lib/format/dates';
import {
  EVENT_STATUS_LABELS,
  EVENT_TYPE_LABELS,
  EXPORT_FORMAT_LABELS,
  REPORT_TYPE_LABELS,
} from '@/lib/labels';
import { notifyError, notifySuccess } from '@/stores/notification.store';
import { useSessionStore } from '@/stores/session.store';
import { useDownloadExportMutation, useExportQuery } from '../hooks/use-reports';
import { REPORT_MODE_LABELS, type ExportView } from '../reports.types';
import { getReportsErrorMessage } from '../utils/reports-errors';
import { isValidReportUuid } from '../utils/reports-filters';

const GEO_LEVEL_LABELS = {
  country: 'Pays',
  region: 'Région',
  city: 'Ville',
} as const;

function isExpired(record: ExportView): boolean {
  return (
    record.status === 'EXPIRED' ||
    (record.expiresAt !== null && new Date(record.expiresAt).getTime() <= Date.now())
  );
}

function MetadataRow({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</dt>
      <dd className="mt-1 text-sm text-foreground">{value}</dd>
    </div>
  );
}

export function ExportDetailPage() {
  const organizationId = useSessionStore((state) => state.activeOrganization?.id ?? '');
  const { exportId = '' } = useParams();
  const validId = isValidReportUuid(exportId);
  const exportQuery = useExportQuery(organizationId, exportId, validId);
  const eventsQuery = useEventOptionsQuery(organizationId, true);
  const downloadMutation = useDownloadExportMutation(organizationId, exportId);
  const [downloadError, setDownloadError] = useState<string | null>(null);

  const record = exportQuery.data;
  const events = eventsQuery.data ?? [];
  const eventNames =
    record?.parameters.eventIds?.map((id) => events.find((event) => event.id === id)?.name ?? id) ??
    [];

  function handleDownload(current: ExportView): void {
    setDownloadError(null);

    downloadMutation.mutate(undefined, {
      onSuccess: (result) => {
        const url = URL.createObjectURL(result.blob);
        const link = document.createElement('a');

        link.href = url;
        link.download = result.filename ?? `export-${current.id}.${current.format.toLowerCase()}`;
        document.body.append(link);
        link.click();
        link.remove();
        window.setTimeout(() => {
          URL.revokeObjectURL(url);
        }, 1_000);
        notifySuccess('Le téléchargement de l’export a démarré.');
      },
      onError: (error) => {
        const message = getReportsErrorMessage(
          error,
          'Le fichier de l’export n’a pas pu être téléchargé.',
        );

        setDownloadError(message);
        notifyError(message);
      },
    });
  }

  if (organizationId.length === 0) {
    return (
      <div className="space-y-6">
        <PageHeader
          eyebrow="Organisation / Données"
          title="Suivi de l’export"
          backTo={{ to: '/reports', label: 'Retour aux rapports' }}
        />
        <EmptyState
          title="Aucune organisation active"
          description="Sélectionnez une organisation pour consulter cet export."
        />
      </div>
    );
  }

  if (!validId) {
    return (
      <div className="space-y-6">
        <PageHeader
          eyebrow="Organisation / Données"
          title="Export introuvable"
          backTo={{ to: '/reports', label: 'Retour aux rapports' }}
        />
        <EmptyState
          title="Identifiant d’export invalide"
          description="Le lien utilisé ne correspond pas à un export valide."
          action={<LinkButton to="/reports">Revenir aux rapports</LinkButton>}
        />
      </div>
    );
  }

  if (exportQuery.isPending) {
    return (
      <div className="space-y-6">
        <PageHeader
          eyebrow="Organisation / Données"
          title="Suivi de l’export"
          backTo={{ to: '/reports', label: 'Retour aux rapports' }}
        />
        <div className="rounded-xl border border-border bg-card p-5 shadow-sm">
          <PanelSkeleton rows={5} label="Chargement de l’export" />
        </div>
      </div>
    );
  }

  if (exportQuery.isError || record === undefined) {
    return (
      <div className="space-y-6">
        <PageHeader
          eyebrow="Organisation / Données"
          title="Export indisponible"
          backTo={{ to: '/reports', label: 'Retour aux rapports' }}
        />
        <ErrorState
          title="Export indisponible"
          message={getReportsErrorMessage(exportQuery.error, 'Cet export n’a pas pu être chargé.')}
          onRetry={() => {
            void exportQuery.refetch();
          }}
          retrying={exportQuery.isFetching}
        />
      </div>
    );
  }

  const expired = isExpired(record);
  const canDownload = record.status === 'COMPLETED' && !expired;
  const parameters = record.parameters;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Organisation / Données"
        title={REPORT_TYPE_LABELS[record.reportType]}
        description={`Export ${EXPORT_FORMAT_LABELS[record.format]} généré de façon asynchrone. La disponibilité et le téléchargement sont contrôlés par le backend.`}
        backTo={{ to: '/reports', label: 'Retour aux rapports' }}
        actions={
          <>
            <Button
              type="button"
              variant="secondary"
              loading={exportQuery.isFetching && !exportQuery.isPending}
              icon={<RefreshCw className="size-4" />}
              onClick={() => {
                void exportQuery.refetch();
              }}
            >
              Actualiser
            </Button>
            <Button
              type="button"
              onClick={() => handleDownload(record)}
              loading={downloadMutation.isPending}
              disabled={!canDownload}
              icon={<Download className="size-4" />}
            >
              Télécharger
            </Button>
          </>
        }
      />

      <section
        aria-labelledby="export-status-title"
        className="rounded-xl border border-border bg-card p-5 shadow-sm"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <h2 id="export-status-title" className="text-sm font-semibold text-foreground">
              Statut
            </h2>
            <ExportStatusBadge status={record.status} />
          </div>
          <p className="text-xs text-muted-foreground">
            Demande créée le {formatDateTime(record.createdAt)}
          </p>
        </div>

        {record.status === 'PENDING' || record.status === 'PROCESSING' ? (
          <p
            className="mt-3 flex items-center gap-2 rounded-md border border-info-border bg-info-soft px-3 py-2 text-sm text-info"
            role="status"
            aria-live="polite"
          >
            <Clock aria-hidden="true" className="size-4 shrink-0" />
            Génération en cours. Cette page est actualisée automatiquement dès que le statut change.
          </p>
        ) : null}

        {record.status === 'FAILED' ? (
          <p
            className="mt-3 rounded-md border border-danger-border bg-danger-soft px-3 py-2 text-sm text-danger"
            role="alert"
          >
            {record.errorMessage ?? 'La génération de cet export a échoué.'}
          </p>
        ) : null}

        {expired ? (
          <p className="mt-3 flex flex-wrap items-center gap-2 rounded-md border border-warning-border bg-warning-soft px-3 py-2 text-sm text-warning">
            <Clock aria-hidden="true" className="size-4 shrink-0" />
            Cet export a expiré et ne peut plus être téléchargé.
            <Link to="/reports" className="font-medium underline underline-offset-4">
              Demander un nouvel export
            </Link>
          </p>
        ) : null}

        {canDownload ? (
          <p className="mt-3 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            <FileDown aria-hidden="true" className="size-4" />
            Fichier prêt
            {record.expiresAt === null
              ? '.'
              : `, disponible jusqu’au ${formatDateTime(record.expiresAt)}.`}
          </p>
        ) : null}

        {downloadError === null ? null : (
          <p
            className="mt-3 rounded-md border border-danger-border bg-danger-soft px-3 py-2 text-sm text-danger"
            role="alert"
          >
            {downloadError}
          </p>
        )}
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <section
          aria-labelledby="export-metadata-title"
          className="rounded-xl border border-border bg-card p-5 shadow-sm"
        >
          <h2 id="export-metadata-title" className="text-sm font-semibold text-foreground">
            Génération et fichier
          </h2>
          <dl className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <MetadataRow label="Rapport" value={REPORT_TYPE_LABELS[record.reportType]} />
            <MetadataRow label="Format" value={EXPORT_FORMAT_LABELS[record.format]} />
            <MetadataRow label="Taille" value={formatFileSize(record.fileSizeBytes)} />
            <MetadataRow
              label="Généré le"
              value={record.generatedAt === null ? '—' : formatDateTime(record.generatedAt)}
            />
            <MetadataRow
              label="Expire le"
              value={record.expiresAt === null ? '—' : formatDateTime(record.expiresAt)}
            />
            <MetadataRow
              label="Téléchargé le"
              value={record.downloadedAt === null ? '—' : formatDateTime(record.downloadedAt)}
            />
          </dl>
          <p className="mt-4 flex items-start gap-2 text-xs leading-5 text-muted-foreground">
            <ShieldCheck aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            Le lien de téléchargement est signé et temporaire. Il est délivré par le backend au
            moment du téléchargement, jamais stocké dans le navigateur.
          </p>
          {record.pseudonymized ? (
            <p className="mt-3 rounded-md border border-border bg-muted px-3 py-2 text-xs leading-5 text-muted-foreground">
              Cet export contient des données pseudonymisées, conformément aux restrictions de votre
              rôle.
            </p>
          ) : null}
        </section>

        <section
          aria-labelledby="export-parameters-title"
          className="rounded-xl border border-border bg-card p-5 shadow-sm"
        >
          <h2 id="export-parameters-title" className="text-sm font-semibold text-foreground">
            Périmètre demandé
          </h2>
          <dl className="mt-4 space-y-4">
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Événements
              </dt>
              <dd className="mt-1 text-sm text-foreground">
                {eventNames.length === 0 ? (
                  'Tous les événements autorisés par le périmètre backend.'
                ) : (
                  <ul className="list-disc space-y-1 pl-5">
                    {eventNames.map((name, index) => (
                      <li key={`${name}-${index}`}>{name}</li>
                    ))}
                  </ul>
                )}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Période
              </dt>
              <dd className="mt-1 text-sm text-foreground">
                {parameters.from === undefined || parameters.to === undefined
                  ? 'Période par défaut du périmètre backend.'
                  : `${formatDateTime(parameters.from)} → ${formatDateTime(parameters.to)}`}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Filtres
              </dt>
              <dd className="mt-1 space-y-1 text-sm text-foreground">
                <p>
                  Type d’événement :{' '}
                  {parameters.eventType === undefined
                    ? 'tous'
                    : EVENT_TYPE_LABELS[parameters.eventType]}
                </p>
                <p>
                  Statuts :{' '}
                  {parameters.eventStatuses === undefined
                    ? 'tous'
                    : parameters.eventStatuses
                        .map((status) => EVENT_STATUS_LABELS[status])
                        .join(', ')}
                </p>
                <p>
                  Mode :{' '}
                  {parameters.mode === undefined
                    ? 'automatique'
                    : REPORT_MODE_LABELS[parameters.mode]}
                </p>
                {parameters.geoLevel === undefined ? null : (
                  <p>Niveau géographique : {GEO_LEVEL_LABELS[parameters.geoLevel]}</p>
                )}
              </dd>
            </div>
          </dl>
        </section>
      </div>

      <p className="text-xs leading-5 text-muted-foreground">
        Les exports sont immuables. Pour un autre périmètre, créez une nouvelle demande depuis la
        page des rapports.
      </p>
    </div>
  );
}

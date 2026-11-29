import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { Clock, Download, FileUp, RefreshCw, ShieldCheck } from 'lucide-react';
import { PageHeader } from '@/components/layout/page-header';
import { EmptyState, ErrorState, PanelSkeleton } from '@/components/feedback/states';
import { ImportStatusBadge } from '@/components/domain/status-badges';
import { Button } from '@/components/ui/button';
import { LinkButton } from '@/components/ui/link-button';
import { useEventOptionsQuery } from '@/features/events/hooks/use-events';
import { formatDateTime } from '@/lib/format/dates';
import { DUPLICATE_STRATEGY_LABELS, IMPORT_TYPE_LABELS } from '@/lib/labels';
import { notifyError, notifySuccess } from '@/stores/notification.store';
import { useSessionStore } from '@/stores/session.store';
import { useDownloadImportReportMutation, useImportQuery } from '../hooks/use-imports';
import { IMPORT_FORMAT_LABELS, type ImportView } from '../imports.types';
import { getImportErrorCodeMessage, getImportsErrorMessage } from '../utils/imports-errors';
import { isValidImportUuid } from '../utils/imports-filters';
import { DELIMITER_LABELS } from '../utils/import-values';

function MetadataRow({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</dt>
      <dd className="mt-1 text-sm text-foreground">{value}</dd>
    </div>
  );
}

function CounterValue({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-lg border border-border bg-background px-3 py-2">
      <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</dt>
      <dd className="mt-1 text-lg font-semibold text-foreground">{value}</dd>
    </div>
  );
}

export function ImportDetailPage() {
  const organizationId = useSessionStore((state) => state.activeOrganization?.id ?? '');
  const { importId = '' } = useParams();
  const validId = isValidImportUuid(importId);
  const importQuery = useImportQuery(organizationId, importId, validId);
  const eventsQuery = useEventOptionsQuery(organizationId, true);
  const downloadMutation = useDownloadImportReportMutation();
  const [downloadError, setDownloadError] = useState<string | null>(null);

  const record = importQuery.data;
  const eventName =
    record?.eventId === null || record?.eventId === undefined
      ? null
      : (eventsQuery.data?.find((event) => event.id === record.eventId)?.name ?? record.eventId);

  function handleDownload(current: ImportView): void {
    setDownloadError(null);

    downloadMutation.mutate(current.id, {
      onSuccess: (result) => {
        const url = URL.createObjectURL(result.blob);
        const link = document.createElement('a');

        link.href = url;
        link.download = result.filename ?? `import-${current.id}-errors.csv`;
        document.body.append(link);
        link.click();
        link.remove();
        window.setTimeout(() => {
          URL.revokeObjectURL(url);
        }, 1_000);
        notifySuccess('Le téléchargement du rapport d’erreurs a démarré.');
      },
      onError: (error) => {
        const message = getImportsErrorMessage(
          error,
          'Le rapport d’erreurs n’a pas pu être téléchargé.',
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
          title="Suivi de l’import"
          backTo={{ to: '/ingestion', label: 'Retour à l’ingestion' }}
        />
        <EmptyState
          title="Aucune organisation active"
          description="Sélectionnez une organisation pour consulter cet import."
        />
      </div>
    );
  }

  if (!validId) {
    return (
      <div className="space-y-6">
        <PageHeader
          eyebrow="Organisation / Données"
          title="Import introuvable"
          backTo={{ to: '/ingestion', label: 'Retour à l’ingestion' }}
        />
        <EmptyState
          title="Identifiant d’import invalide"
          description="Le lien utilisé ne correspond pas à un import valide."
          action={<LinkButton to="/ingestion">Revenir à l’ingestion</LinkButton>}
        />
      </div>
    );
  }

  if (importQuery.isPending) {
    return (
      <div className="space-y-6">
        <PageHeader
          eyebrow="Organisation / Données"
          title="Suivi de l’import"
          backTo={{ to: '/ingestion', label: 'Retour à l’ingestion' }}
        />
        <div className="rounded-xl border border-border bg-card p-5 shadow-sm">
          <PanelSkeleton rows={5} label="Chargement de l’import" />
        </div>
      </div>
    );
  }

  if (importQuery.isError || record === undefined) {
    return (
      <div className="space-y-6">
        <PageHeader
          eyebrow="Organisation / Données"
          title="Import indisponible"
          backTo={{ to: '/ingestion', label: 'Retour à l’ingestion' }}
        />
        <ErrorState
          title="Import indisponible"
          message={getImportsErrorMessage(importQuery.error, 'Cet import n’a pas pu être chargé.')}
          onRetry={() => {
            void importQuery.refetch();
          }}
          retrying={importQuery.isFetching}
        />
      </div>
    );
  }

  const metadata = record.previewMetadata ?? {};
  const failureMessage = getImportErrorCodeMessage(record.errorCode);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Organisation / Données"
        title={record.originalFilename}
        description={`Import ${IMPORT_TYPE_LABELS[record.type]} au format ${IMPORT_FORMAT_LABELS[record.format]}, traité de façon asynchrone par le backend.`}
        backTo={{ to: '/ingestion', label: 'Retour à l’ingestion' }}
        actions={
          <>
            <Button
              type="button"
              variant="secondary"
              loading={importQuery.isFetching && !importQuery.isPending}
              icon={<RefreshCw className="size-4" />}
              onClick={() => {
                void importQuery.refetch();
              }}
            >
              Actualiser
            </Button>
            <Button
              type="button"
              onClick={() => handleDownload(record)}
              loading={downloadMutation.isPending}
              disabled={!record.hasErrorReport}
              icon={<Download className="size-4" />}
            >
              Rapport d’erreurs
            </Button>
          </>
        }
      />

      <section
        aria-labelledby="import-status-title"
        className="rounded-xl border border-border bg-card p-5 shadow-sm"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <h2 id="import-status-title" className="text-sm font-semibold text-foreground">
              Statut
            </h2>
            <ImportStatusBadge status={record.status} />
          </div>
          <p className="text-xs text-muted-foreground">
            Créé le {formatDateTime(record.createdAt)}
          </p>
        </div>

        {record.status === 'PENDING' || record.status === 'PROCESSING' ? (
          <p
            className="mt-3 flex items-center gap-2 rounded-md border border-info-border bg-info-soft px-3 py-2 text-sm text-info"
            role="status"
            aria-live="polite"
          >
            <Clock aria-hidden="true" className="size-4 shrink-0" />
            Traitement en cours. Cette page est actualisée automatiquement dès que le statut change.
          </p>
        ) : null}

        {record.status === 'FAILED' ? (
          <div
            className="mt-3 space-y-2 rounded-md border border-danger-border bg-danger-soft px-3 py-2 text-sm text-danger"
            role="alert"
          >
            <p className="font-medium">
              {failureMessage ?? 'Le traitement de cet import a échoué.'}
            </p>
            {record.errorCode === null ? null : (
              <p className="text-xs">
                Code : <span className="font-mono">{record.errorCode}</span>
              </p>
            )}
            {record.errorMessage === null ? null : (
              <details>
                <summary className="cursor-pointer text-xs font-medium">
                  Détail retourné par le serveur
                </summary>
                <p className="mt-1 text-xs leading-5">{record.errorMessage}</p>
              </details>
            )}
          </div>
        ) : null}

        {record.status === 'COMPLETED' ? (
          <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
            <CounterValue label="Lignes" value={record.totalRows} />
            <CounterValue label="Traitées" value={record.processedRows} />
            <CounterValue label="Réussies" value={record.successRows} />
            <CounterValue label="Erreurs" value={record.errorRows} />
            <div className="rounded-lg border border-border bg-background px-3 py-2">
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Rapport
              </dt>
              <dd className="mt-1 text-sm font-semibold text-foreground">
                {record.hasErrorReport ? 'Disponible' : 'Aucune erreur'}
              </dd>
            </div>
          </dl>
        ) : null}

        {record.hasErrorReport ? (
          <p className="mt-3 flex items-start gap-2 text-xs leading-5 text-muted-foreground">
            <ShieldCheck aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            Le rapport d’erreurs est délivré via un lien signé temporaire généré par le backend au
            moment du téléchargement.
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
          aria-labelledby="import-metadata-title"
          className="rounded-xl border border-border bg-card p-5 shadow-sm"
        >
          <h2 id="import-metadata-title" className="text-sm font-semibold text-foreground">
            Import
          </h2>
          <dl className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <MetadataRow label="Type" value={IMPORT_TYPE_LABELS[record.type]} />
            <MetadataRow label="Format" value={IMPORT_FORMAT_LABELS[record.format]} />
            <MetadataRow label="Événement" value={eventName ?? 'Import global (hors événement)'} />
            <MetadataRow
              label="Stratégie de doublons"
              value={DUPLICATE_STRATEGY_LABELS[record.duplicateStrategy]}
            />
            <MetadataRow
              label="Début du traitement"
              value={record.startedAt === null ? '—' : formatDateTime(record.startedAt)}
            />
            <MetadataRow
              label="Fin du traitement"
              value={record.completedAt === null ? '—' : formatDateTime(record.completedAt)}
            />
          </dl>
        </section>

        <section
          aria-labelledby="import-analysis-title"
          className="rounded-xl border border-border bg-card p-5 shadow-sm"
        >
          <h2 id="import-analysis-title" className="text-sm font-semibold text-foreground">
            Analyse du fichier
          </h2>
          {metadata.totalRows === undefined && metadata.columns === undefined ? (
            <p className="mt-3 text-sm text-muted-foreground">
              Aucune métadonnée d’analyse n’est disponible pour cet import.
            </p>
          ) : (
            <>
              <dl className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <MetadataRow
                  label="Lignes détectées"
                  value={metadata.totalRows === undefined ? '—' : String(metadata.totalRows)}
                />
                <MetadataRow
                  label="Délimiteur"
                  value={
                    metadata.delimiter === undefined ? '—' : DELIMITER_LABELS[metadata.delimiter]
                  }
                />
              </dl>
              {metadata.columns === undefined || metadata.columns.length === 0 ? null : (
                <div className="mt-4">
                  <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    Colonnes
                  </p>
                  <p className="mt-1 break-words font-mono text-xs leading-5 text-foreground">
                    {metadata.columns.join(', ')}
                  </p>
                </div>
              )}
              {metadata.createdRows === undefined &&
              metadata.updatedRows === undefined &&
              metadata.skippedRows === undefined &&
              metadata.invalidRows === undefined ? null : (
                <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {metadata.createdRows === undefined ? null : (
                    <CounterValue label="Créées" value={metadata.createdRows} />
                  )}
                  {metadata.updatedRows === undefined ? null : (
                    <CounterValue label="Mises à jour" value={metadata.updatedRows} />
                  )}
                  {metadata.skippedRows === undefined ? null : (
                    <CounterValue label="Ignorées" value={metadata.skippedRows} />
                  )}
                  {metadata.invalidRows === undefined ? null : (
                    <CounterValue label="Invalides" value={metadata.invalidRows} />
                  )}
                </dl>
              )}
            </>
          )}
        </section>
      </div>

      <p className="flex items-start gap-2 text-xs leading-5 text-muted-foreground">
        <FileUp aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
        Les compteurs et le rapport d’erreurs proviennent du traitement serveur. Ils ne sont ni
        recalculés ni simulés dans le navigateur.
      </p>
    </div>
  );
}

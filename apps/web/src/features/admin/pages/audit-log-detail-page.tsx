import { useParams } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';
import { PageHeader } from '@/components/layout/page-header';
import { EmptyState, ErrorState, PanelSkeleton } from '@/components/feedback/states';
import { AuditResultBadge } from '@/components/domain/status-badges';
import { LinkButton } from '@/components/ui/link-button';
import { AUDIT_CATEGORY_LABELS } from '@/lib/labels';
import { formatUtcTimestamp } from '@/lib/format/dates';
import { useSessionStore } from '@/stores/session.store';
import { useAuditLogQuery } from '../hooks/use-audit-logs';
import { getAdminErrorMessage } from '../utils/admin-errors';
import { isValidUuid } from '../utils/audit-filters';

function MetadataRow({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</dt>
      <dd className="mt-1 break-words text-sm text-foreground">{value}</dd>
    </div>
  );
}

export function AuditLogDetailPage() {
  const organizationId = useSessionStore((state) => state.activeOrganization?.id ?? '');
  const currentUserId = useSessionStore((state) => state.user?.id ?? '');
  const { auditLogId = '' } = useParams();
  const validId = isValidUuid(auditLogId);
  const auditLogQuery = useAuditLogQuery(organizationId, auditLogId, validId);
  const log = auditLogQuery.data;

  const backTo = { to: '/admin/audit', label: 'Retour au journal d’audit' };

  if (organizationId.length === 0) {
    return (
      <div className="space-y-6">
        <PageHeader eyebrow="Administration" title="Événement d’audit" backTo={backTo} />
        <EmptyState
          title="Aucune organisation active"
          description="Sélectionnez une organisation pour consulter cet événement."
        />
      </div>
    );
  }

  if (!validId) {
    return (
      <div className="space-y-6">
        <PageHeader eyebrow="Administration" title="Événement introuvable" backTo={backTo} />
        <EmptyState
          title="Identifiant invalide"
          description="Le lien utilisé ne correspond pas à un événement d’audit valide."
          action={<LinkButton to="/admin/audit">Revenir au journal</LinkButton>}
        />
      </div>
    );
  }

  if (auditLogQuery.isPending) {
    return (
      <div className="space-y-6">
        <PageHeader eyebrow="Administration" title="Événement d’audit" backTo={backTo} />
        <div className="rounded-xl border border-border bg-card p-5 shadow-sm">
          <PanelSkeleton rows={5} label="Chargement de l’événement d’audit" />
        </div>
      </div>
    );
  }

  if (auditLogQuery.isError || log === undefined) {
    return (
      <div className="space-y-6">
        <PageHeader eyebrow="Administration" title="Événement indisponible" backTo={backTo} />
        <ErrorState
          title="Événement indisponible"
          message={getAdminErrorMessage(
            auditLogQuery.error,
            'Cet événement d’audit n’a pas pu être chargé.',
          )}
          onRetry={() => {
            void auditLogQuery.refetch();
          }}
          retrying={auditLogQuery.isFetching}
        />
      </div>
    );
  }

  const actorLabel =
    log.actorUserId === null
      ? 'Système'
      : log.actorUserId === currentUserId
        ? `Vous (${log.actorUserId})`
        : log.actorUserId;
  const metadata = JSON.stringify(log.metadata, null, 2) ?? '{}';

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Administration"
        title="Événement d’audit"
        description={`${AUDIT_CATEGORY_LABELS[log.category]} · ${log.actionType}`}
        backTo={backTo}
      />

      <section className="rounded-xl border border-border bg-card p-5 shadow-sm">
        <div className="flex flex-wrap items-center gap-2">
          <AuditResultBadge result={log.result} />
          <span className="text-xs text-muted-foreground">{log.resourceType}</span>
        </div>

        <dl className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <MetadataRow label="Catégorie" value={AUDIT_CATEGORY_LABELS[log.category]} />
          <MetadataRow label="Action" value={log.actionType} />
          <MetadataRow label="Horodatage UTC" value={formatUtcTimestamp(log.createdAt)} />
          <MetadataRow label="Acteur" value={actorLabel} />
          <MetadataRow label="Type de ressource" value={log.resourceType} />
          <MetadataRow label="Identifiant de ressource" value={log.resourceId ?? 'Non renseigné'} />
          <MetadataRow label="Adresse IP" value={log.ipAddress ?? 'Non renseignée'} />
          <MetadataRow label="User-Agent" value={log.userAgent ?? 'Non renseigné'} />
          <MetadataRow label="Identifiant de l’événement" value={log.id} />
        </dl>
      </section>

      <section className="rounded-xl border border-border bg-card p-5 shadow-sm">
        <h2 className="text-sm font-semibold text-foreground">Métadonnées assainies</h2>
        <p className="mt-1 text-xs leading-5 text-muted-foreground">
          Le backend applique la réduction des valeurs sensibles et les limites de taille avant
          l’envoi. Les valeurs ci-dessous sont affichées telles que reçues.
        </p>
        <pre className="mt-3 max-h-[28rem] overflow-auto rounded-md border border-border bg-muted p-3 font-mono text-xs leading-5 text-foreground">
          {metadata}
        </pre>
      </section>

      <p className="flex items-start gap-2 text-xs leading-5 text-muted-foreground">
        <ShieldCheck aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
        Une valeur [REDACTED] signifie que le backend a masqué une donnée sensible. Aucun secret
        n’est reconstitué ou affiché en clair par le frontend.
      </p>
    </div>
  );
}

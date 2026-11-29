import type { ReactNode } from 'react';
import { Link, useParams } from 'react-router-dom';
import { PageHeader } from '@/components/layout/page-header';
import { ErrorState, PanelSkeleton } from '@/components/feedback/states';
import { TransactionStatusBadge } from '@/components/domain/status-badges';
import { Card } from '@/components/ui/card';
import { getApiErrorMessage } from '@/lib/api/messages';
import { formatDateTime } from '@/lib/format/dates';
import { formatCurrency } from '@/lib/format/money';
import { TRANSACTION_STATUS_LABELS, TRANSACTION_TYPE_LABELS } from '@/lib/labels';
import { useSessionStore } from '@/stores/session.store';
import { useRefundQuery } from '../hooks/use-payments';

export function RefundDetailPage() {
  const { refundId = '' } = useParams<{ refundId: string }>();
  const organizationId = useSessionStore((state) => state.activeOrganization?.id ?? '');
  const refundQuery = useRefundQuery(organizationId, refundId);

  if (refundQuery.isPending) {
    return (
      <div className="space-y-6">
        <PageHeader
          eyebrow="Organisation / Finance"
          title="Remboursement"
          backTo={{ to: '/payments?tab=refunds', label: 'Retour aux remboursements' }}
        />
        <div className="rounded-xl border border-border bg-card p-5">
          <PanelSkeleton label="Chargement du remboursement" />
        </div>
      </div>
    );
  }

  if (refundQuery.isError || refundQuery.data === undefined) {
    return (
      <div className="space-y-6">
        <PageHeader
          eyebrow="Organisation / Finance"
          title="Remboursement"
          backTo={{ to: '/payments?tab=refunds', label: 'Retour aux remboursements' }}
        />
        <ErrorState
          message={getApiErrorMessage(
            refundQuery.error,
            'Le remboursement n’a pas pu être chargé ou n’est pas accessible avec votre rôle.',
          )}
          onRetry={() => {
            void refundQuery.refetch();
          }}
          retrying={refundQuery.isFetching}
        />
      </div>
    );
  }

  const refund = refundQuery.data;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Organisation / Finance"
        title={`Remboursement de ${formatCurrency(refund.amount)}`}
        description={`${refund.transaction.event.name} · ${TRANSACTION_TYPE_LABELS[refund.transaction.type]}`}
        backTo={{ to: '/payments?tab=refunds', label: 'Retour aux remboursements' }}
      />

      <Card>
        <div className="border-b border-border px-5 py-4">
          <h2 className="text-sm font-semibold text-foreground">Détail du remboursement</h2>
        </div>
        <dl className="grid grid-cols-1 gap-x-6 gap-y-5 px-5 py-5 sm:grid-cols-2">
          <InfoRow label="Montant">{formatCurrency(refund.amount)}</InfoRow>
          <InfoRow label="Remboursé le">{formatDateTime(refund.refundedAt)}</InfoRow>
          <InfoRow label="Événement">
            <Link
              to={`/events/${refund.transaction.event.id}`}
              className="font-medium text-brand-700 underline-offset-4 hover:underline"
            >
              {refund.transaction.event.name}
            </Link>
          </InfoRow>
          <InfoRow label="Transaction">
            <Link
              to={`/payments/${refund.transaction.id}`}
              className="font-medium text-brand-700 underline-offset-4 hover:underline"
            >
              Consulter la transaction
            </Link>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              <TransactionStatusBadge status={refund.transaction.status} />
              <span>
                {TRANSACTION_STATUS_LABELS[refund.transaction.status]} ·{' '}
                {formatCurrency(refund.transaction.amount)}
              </span>
            </div>
          </InfoRow>
          <InfoRow label="Motif" className="sm:col-span-2">
            {refund.reason ?? <span className="text-muted-foreground">Non renseigné</span>}
          </InfoRow>
          <InfoRow label="Enregistré par" className="sm:col-span-2">
            {refund.createdByUserId === null ? (
              <span className="text-muted-foreground">Utilisateur non renseigné</span>
            ) : (
              <span className="font-mono text-xs">{refund.createdByUserId}</span>
            )}
          </InfoRow>
          <InfoRow label="Identifiant" className="sm:col-span-2">
            <span className="font-mono text-xs">{refund.id}</span>
          </InfoRow>
        </dl>
      </Card>

      <p className="text-xs leading-5 text-muted-foreground">
        Un remboursement est définitif : aucun endpoint de modification ou d’annulation n’est exposé
        par le backend.
      </p>
    </div>
  );
}

function InfoRow({
  label,
  children,
  className,
}: {
  label: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={className}>
      <dt className="text-caption font-semibold uppercase tracking-wide text-muted-foreground">
        {label}
      </dt>
      <dd className="mt-1 text-sm leading-6 text-foreground">{children}</dd>
    </div>
  );
}

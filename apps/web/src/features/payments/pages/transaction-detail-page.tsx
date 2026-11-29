import { useMemo, useState, type ReactNode } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Banknote, CheckCircle2, CircleSlash, XCircle } from 'lucide-react';
import { PageHeader } from '@/components/layout/page-header';
import { EmptyState, ErrorState, PanelSkeleton } from '@/components/feedback/states';
import { TransactionStatusBadge } from '@/components/domain/status-badges';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/dialog';
import { LoadMoreFooter } from '@/components/ui/load-more';
import { Table, TableShell, TBody, Td, Th, THead, Tr } from '@/components/ui/table';
import { getApiErrorMessage } from '@/lib/api/messages';
import { formatDateTime } from '@/lib/format/dates';
import { formatCurrency } from '@/lib/format/money';
import { TRANSACTION_STATUS_LABELS, TRANSACTION_TYPE_LABELS } from '@/lib/labels';
import { notifySuccess } from '@/stores/notification.store';
import { useSessionStore } from '@/stores/session.store';
import { usePermissions } from '@/hooks/use-permissions';
import {
  useTransactionQuery,
  useTransactionRefundsQuery,
  useUpdateTransactionStatusMutation,
} from '../hooks/use-payments';
import {
  MANUAL_TRANSACTION_STATUS_LABELS,
  MANUAL_TRANSACTION_TRANSITIONS,
  type ManualTransactionStatus,
  type TransactionView,
} from '../transactions.types';
import { RefundCreateDialog } from '../components/refund-create-dialog';

const STATUS_ICONS: Record<ManualTransactionStatus, ReactNode> = {
  PAID: <CheckCircle2 aria-hidden="true" className="size-4" />,
  FAILED: <XCircle aria-hidden="true" className="size-4" />,
  CANCELLED: <CircleSlash aria-hidden="true" className="size-4" />,
};

export function TransactionDetailPage() {
  const { transactionId = '' } = useParams<{ transactionId: string }>();
  const organizationId = useSessionStore((state) => state.activeOrganization?.id ?? '');
  const { can } = usePermissions();
  const transactionQuery = useTransactionQuery(organizationId, transactionId);

  if (transactionQuery.isPending) {
    return (
      <div className="space-y-6">
        <PageHeader
          eyebrow="Organisation / Finance"
          title="Transaction"
          backTo={{ to: '/payments', label: 'Retour aux paiements' }}
        />
        <div className="rounded-xl border border-border bg-card p-5">
          <PanelSkeleton label="Chargement de la transaction" />
        </div>
      </div>
    );
  }

  if (transactionQuery.isError || transactionQuery.data === undefined) {
    return (
      <div className="space-y-6">
        <PageHeader
          eyebrow="Organisation / Finance"
          title="Transaction"
          backTo={{ to: '/payments', label: 'Retour aux paiements' }}
        />
        <ErrorState
          message={getApiErrorMessage(
            transactionQuery.error,
            'La transaction n’a pas pu être chargée ou n’est pas accessible avec votre rôle.',
          )}
          onRetry={() => {
            void transactionQuery.refetch();
          }}
          retrying={transactionQuery.isFetching}
        />
      </div>
    );
  }

  return (
    <TransactionDetail
      key={transactionQuery.data.id}
      organizationId={organizationId}
      transaction={transactionQuery.data}
      canWrite={can('payments.write')}
    />
  );
}

function TransactionDetail({
  organizationId,
  transaction,
  canWrite,
}: {
  organizationId: string;
  transaction: TransactionView;
  canWrite: boolean;
}) {
  const [pendingStatus, setPendingStatus] = useState<ManualTransactionStatus | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [refundDialogOpen, setRefundDialogOpen] = useState(false);

  const statusMutation = useUpdateTransactionStatusMutation(organizationId, transaction.id);
  const refundsQuery = useTransactionRefundsQuery(
    organizationId,
    { eventId: transaction.eventId, transactionId: transaction.id, sort: '-refundedAt' },
    true,
  );
  const refunds = useMemo(
    () => refundsQuery.data?.pages.flatMap((page) => page.data) ?? [],
    [refundsQuery.data],
  );

  const manualStatuses = MANUAL_TRANSACTION_TRANSITIONS[transaction.status] ?? [];
  const canRefund = transaction.status === 'PAID' || transaction.status === 'PARTIALLY_REFUNDED';

  async function confirmStatusChange(): Promise<void> {
    if (pendingStatus === null) {
      return;
    }

    setActionError(null);

    try {
      await statusMutation.mutateAsync(pendingStatus);
      notifySuccess(
        `La transaction a été marquée « ${TRANSACTION_STATUS_LABELS[pendingStatus]} ».`,
      );
      setPendingStatus(null);
    } catch (error) {
      setActionError(getApiErrorMessage(error, 'Le statut n’a pas pu être modifié.'));
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Organisation / Finance"
        title={`${TRANSACTION_TYPE_LABELS[transaction.type]} · ${formatCurrency(transaction.amount)}`}
        description={transaction.event.name}
        backTo={{ to: '/payments', label: 'Retour aux paiements' }}
        actions={
          canWrite && canRefund ? (
            <Button
              variant="secondary"
              icon={<Banknote aria-hidden="true" className="size-4" />}
              onClick={() => setRefundDialogOpen(true)}
            >
              Enregistrer un remboursement
            </Button>
          ) : null
        }
      />

      <div className="flex flex-wrap items-center gap-2">
        <TransactionStatusBadge status={transaction.status} />
        <Badge tone="muted">{TRANSACTION_TYPE_LABELS[transaction.type]}</Badge>
        <span className="text-xs text-muted-foreground">
          Créée le {formatDateTime(transaction.createdAt)}
          {transaction.paidAt === null ? '' : ` · Payée le ${formatDateTime(transaction.paidAt)}`}
        </span>
      </div>

      {transaction.status === 'PARTIALLY_REFUNDED' ? (
        <div
          className="rounded-lg border border-warning-border bg-warning-soft px-4 py-3 text-sm text-warning"
          role="status"
        >
          Cette transaction a été partiellement remboursée. Les remboursements restent possibles
          dans la limite du montant payé.
        </div>
      ) : null}

      {transaction.status === 'REFUNDED' ? (
        <div
          className="rounded-lg border border-border bg-muted px-4 py-3 text-sm text-foreground"
          role="status"
        >
          Cette transaction a été intégralement remboursée.
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <div className="border-b border-border px-5 py-4">
            <h2 className="text-sm font-semibold text-foreground">Détail de la transaction</h2>
          </div>
          <dl className="grid grid-cols-1 gap-x-6 gap-y-5 px-5 py-5 sm:grid-cols-2">
            <InfoRow label="Événement">
              <Link
                to={`/events/${transaction.event.id}`}
                className="font-medium text-brand-700 underline-offset-4 hover:underline"
              >
                {transaction.event.name}
              </Link>
            </InfoRow>
            <InfoRow label="Montant">{formatCurrency(transaction.amount)}</InfoRow>
            <InfoRow label="Statut">{TRANSACTION_STATUS_LABELS[transaction.status]}</InfoRow>
            <InfoRow label="Type">{TRANSACTION_TYPE_LABELS[transaction.type]}</InfoRow>
            <InfoRow label="Payée le">
              {transaction.paidAt === null ? (
                <span className="text-muted-foreground">—</span>
              ) : (
                formatDateTime(transaction.paidAt)
              )}
            </InfoRow>
            <InfoRow label="Dernière mise à jour">{formatDateTime(transaction.updatedAt)}</InfoRow>
            {transaction.registration === null ? null : (
              <>
                <InfoRow label="Inscription">
                  <Link
                    to={`/registrations/${transaction.registration.id}`}
                    className="font-medium text-brand-700 underline-offset-4 hover:underline"
                  >
                    Consulter l’inscription
                  </Link>
                </InfoRow>
                <InfoRow label="Participant">
                  <Link
                    to={`/participants/${transaction.registration.participantId}`}
                    className="font-medium text-brand-700 underline-offset-4 hover:underline"
                  >
                    Consulter le participant
                  </Link>
                </InfoRow>
              </>
            )}
            {transaction.boothReservation === null ? null : (
              <InfoRow label="Réservation de stand" className="sm:col-span-2">
                <span className="font-mono text-xs">{transaction.boothReservation.id}</span>
                <div className="text-xs text-muted-foreground">
                  Aucune interface de gestion des stands n’est disponible dans cette version.
                </div>
              </InfoRow>
            )}
            <InfoRow label="Identifiant" className="sm:col-span-2">
              <span className="font-mono text-xs">{transaction.id}</span>
            </InfoRow>
          </dl>
        </Card>

        <Card>
          <div className="border-b border-border px-5 py-4">
            <h2 className="text-sm font-semibold text-foreground">Statut manuel</h2>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">
              Seules les transactions en attente peuvent être mises à jour manuellement.
            </p>
          </div>
          <div className="flex flex-col gap-2 px-5 py-5">
            {!canWrite ? (
              <p className="text-sm text-muted-foreground">
                Votre rôle ne permet pas de modifier les transactions ni d’enregistrer des
                remboursements.
              </p>
            ) : manualStatuses.length === 0 ? (
              <p className="text-sm text-muted-foreground" role="status">
                Aucune transition manuelle n’est disponible pour le statut actuel.
              </p>
            ) : (
              manualStatuses.map((status) => (
                <Button
                  key={status}
                  variant="secondary"
                  size="sm"
                  icon={STATUS_ICONS[status]}
                  onClick={() => {
                    setActionError(null);
                    setPendingStatus(status);
                  }}
                >
                  {MANUAL_TRANSACTION_STATUS_LABELS[status]}
                </Button>
              ))
            )}
          </div>
        </Card>
      </div>

      <Card>
        <div className="border-b border-border px-5 py-4">
          <h2 className="text-sm font-semibold text-foreground">Remboursements</h2>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">
            Les remboursements sont définitifs et journalisés par le backend.
          </p>
        </div>

        {refundsQuery.isPending ? (
          <div className="px-5 py-5">
            <PanelSkeleton rows={3} label="Chargement des remboursements" />
          </div>
        ) : refundsQuery.isError ? (
          <div className="px-5 py-5">
            <ErrorState
              title="Remboursements indisponibles"
              message={getApiErrorMessage(
                refundsQuery.error,
                'Les remboursements n’ont pas pu être chargés.',
              )}
              onRetry={() => {
                void refundsQuery.refetch();
              }}
              retrying={refundsQuery.isFetching}
              compact
            />
          </div>
        ) : refunds.length === 0 ? (
          <div className="px-5 py-5">
            <EmptyState
              title="Aucun remboursement"
              description={
                canRefund
                  ? 'Enregistrez un remboursement depuis l’action en en-tête.'
                  : 'Aucun remboursement n’a été enregistré pour cette transaction.'
              }
              compact
              icon={<Banknote aria-hidden="true" className="size-5" strokeWidth={1.5} />}
            />
          </div>
        ) : (
          <>
            <TableShell>
              <Table className="min-w-[560px]">
                <THead>
                  <tr>
                    <Th>Remboursé le</Th>
                    <Th>Montant</Th>
                    <Th>Motif</Th>
                    <Th className="text-right">Actions</Th>
                  </tr>
                </THead>
                <TBody>
                  {refunds.map((refund) => (
                    <Tr key={refund.id}>
                      <Td className="text-xs text-muted-foreground">
                        {formatDateTime(refund.refundedAt)}
                      </Td>
                      <Td className="font-medium">{formatCurrency(refund.amount)}</Td>
                      <Td
                        className="max-w-64 truncate text-xs text-muted-foreground"
                        title={refund.reason ?? undefined}
                      >
                        {refund.reason ?? '—'}
                      </Td>
                      <Td>
                        <div className="flex justify-end">
                          <Link
                            to={`/payments/refunds/${refund.id}`}
                            className="text-sm font-medium text-brand-700 underline-offset-4 hover:underline"
                          >
                            Consulter
                          </Link>
                        </div>
                      </Td>
                    </Tr>
                  ))}
                </TBody>
              </Table>
            </TableShell>
            <div className="px-5 pb-5">
              <LoadMoreFooter
                hasNextPage={refundsQuery.hasNextPage}
                isFetchingNextPage={refundsQuery.isFetchingNextPage}
                onLoadMore={() => {
                  void refundsQuery.fetchNextPage();
                }}
                loadedCount={refunds.length}
                itemLabel="remboursement"
              />
            </div>
          </>
        )}
      </Card>

      <ConfirmDialog
        open={pendingStatus !== null}
        title={
          pendingStatus === null
            ? ''
            : `Passer la transaction à « ${TRANSACTION_STATUS_LABELS[pendingStatus]} » ?`
        }
        description={
          pendingStatus === 'PAID'
            ? 'La date de paiement sera enregistrée par le backend. Cette action est journalisée.'
            : 'Cette transition est définitive depuis le statut « En attente » et sera journalisée.'
        }
        confirmLabel="Confirmer"
        tone={pendingStatus === 'FAILED' || pendingStatus === 'CANCELLED' ? 'danger' : 'default'}
        loading={statusMutation.isPending}
        onConfirm={() => void confirmStatusChange()}
        onClose={() => {
          if (!statusMutation.isPending) {
            setPendingStatus(null);
            setActionError(null);
          }
        }}
      >
        {actionError === null ? null : (
          <p
            className="rounded-md border border-danger-border bg-danger-soft px-3 py-2 text-sm text-danger"
            role="alert"
          >
            {actionError}
          </p>
        )}
      </ConfirmDialog>

      {refundDialogOpen ? (
        <RefundCreateDialog
          open
          organizationId={organizationId}
          transactionId={transaction.id}
          transactionAmount={transaction.amount}
          onClose={() => setRefundDialogOpen(false)}
        />
      ) : null}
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

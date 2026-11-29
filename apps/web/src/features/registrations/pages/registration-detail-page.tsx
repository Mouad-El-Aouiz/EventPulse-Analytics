import { useState, type ReactNode } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Ban, CheckCircle2, ClipboardCheck, Clock, Ticket, Trash2 } from 'lucide-react';
import { PageHeader } from '@/components/layout/page-header';
import { ErrorState, PanelSkeleton } from '@/components/feedback/states';
import { RegistrationStatusBadge } from '@/components/domain/status-badges';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/dialog';
import { LinkButton } from '@/components/ui/link-button';
import { getApiErrorMessage } from '@/lib/api/messages';
import { formatDateTime } from '@/lib/format/dates';
import { formatCurrency } from '@/lib/format/money';
import { REGISTRATION_SOURCE_LABELS, REGISTRATION_STATUS_LABELS } from '@/lib/labels';
import { notifySuccess } from '@/stores/notification.store';
import { useSessionStore } from '@/stores/session.store';
import { usePermissions } from '@/hooks/use-permissions';
import type { RegistrationView } from '../registrations.types';
import { canTransitionRegistrationStatus } from '../registrations.types';
import {
  useCancelRegistrationMutation,
  useConfirmRegistrationMutation,
  useDeleteRegistrationMutation,
  useRegistrationQuery,
  useUpdateRegistrationMutation,
} from '../hooks/use-registrations';
import { RegistrationTicketDialog } from '../components/registration-ticket-dialog';

type PendingAction = 'confirm' | 'waitlist' | 'cancel' | 'delete';

const ACTION_TITLES: Record<PendingAction, string> = {
  confirm: 'Confirmer l’inscription ?',
  waitlist: 'Placer en liste d’attente ?',
  cancel: 'Annuler l’inscription ?',
  delete: 'Supprimer l’inscription ?',
};

const ACTION_CONFIRM_LABELS: Record<PendingAction, string> = {
  confirm: 'Confirmer',
  waitlist: 'Placer en liste d’attente',
  cancel: 'Annuler l’inscription',
  delete: 'Supprimer',
};

const ACTION_DESCRIPTIONS: Record<PendingAction, string> = {
  confirm:
    'L’inscription passera au statut « Confirmée ». Le backend vérifie que la transition est autorisée.',
  waitlist:
    'L’inscription passera au statut « Liste d’attente ». Cette transition n’est possible que depuis le statut « En attente ».',
  cancel:
    'L’inscription passera au statut « Annulée » et la date d’annulation sera enregistrée. Le backend peut refuser si un check-in valide existe et que votre rôle ne permet pas cette opération.',
  delete:
    'La ligne sera supprimée logiquement. Le backend refuse la suppression si des transactions ou des check-ins sont rattachés.',
};

export function RegistrationDetailPage() {
  const { registrationId = '' } = useParams<{ registrationId: string }>();
  const navigate = useNavigate();
  const organizationId = useSessionStore((state) => state.activeOrganization?.id ?? '');
  const { can } = usePermissions();
  const registrationQuery = useRegistrationQuery(organizationId, registrationId);

  if (registrationQuery.isPending) {
    return (
      <div className="space-y-6">
        <PageHeader
          eyebrow="Organisation / Inscriptions"
          title="Inscription"
          backTo={{ to: '/registrations', label: 'Retour aux inscriptions' }}
        />
        <div className="rounded-xl border border-border bg-card p-5">
          <PanelSkeleton label="Chargement de l’inscription" />
        </div>
      </div>
    );
  }

  if (registrationQuery.isError || registrationQuery.data === undefined) {
    return (
      <div className="space-y-6">
        <PageHeader
          eyebrow="Organisation / Inscriptions"
          title="Inscription"
          backTo={{ to: '/registrations', label: 'Retour aux inscriptions' }}
        />
        <ErrorState
          message={getApiErrorMessage(
            registrationQuery.error,
            'L’inscription n’a pas pu être chargée ou n’est pas accessible avec votre rôle.',
          )}
          onRetry={() => {
            void registrationQuery.refetch();
          }}
          retrying={registrationQuery.isFetching}
        />
      </div>
    );
  }

  return (
    <RegistrationDetail
      key={registrationQuery.data.id}
      organizationId={organizationId}
      registration={registrationQuery.data}
      canWrite={can('registrations.write')}
      canDelete={can('registrations.delete')}
      canViewCheckIns={can('checkins.view')}
      onDeleted={() => navigate('/registrations')}
    />
  );
}

function RegistrationDetail({
  organizationId,
  registration,
  canWrite,
  canDelete,
  canViewCheckIns,
  onDeleted,
}: {
  organizationId: string;
  registration: RegistrationView;
  canWrite: boolean;
  canDelete: boolean;
  canViewCheckIns: boolean;
  onDeleted: () => void;
}) {
  const [pendingAction, setPendingAction] = useState<PendingAction | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [ticketDialogOpen, setTicketDialogOpen] = useState(false);

  const confirmMutation = useConfirmRegistrationMutation(organizationId, registration.id);
  const cancelMutation = useCancelRegistrationMutation(organizationId, registration.id);
  const updateMutation = useUpdateRegistrationMutation(organizationId, registration.id);
  const deleteMutation = useDeleteRegistrationMutation(organizationId);

  const pendingMutation =
    pendingAction === 'confirm'
      ? confirmMutation
      : pendingAction === 'waitlist'
        ? updateMutation
        : pendingAction === 'cancel'
          ? cancelMutation
          : deleteMutation;

  const canConfirm = canTransitionRegistrationStatus(registration.status, 'CONFIRMED');
  const canWaitlist = canTransitionRegistrationStatus(registration.status, 'WAITLISTED');
  const canCancel = canTransitionRegistrationStatus(registration.status, 'CANCELLED');
  const isCancelled = registration.status === 'CANCELLED';

  async function confirmAction(): Promise<void> {
    if (pendingAction === null) {
      return;
    }

    setActionError(null);

    try {
      if (pendingAction === 'confirm') {
        await confirmMutation.mutateAsync();
        notifySuccess('L’inscription a été confirmée.');
      } else if (pendingAction === 'waitlist') {
        await updateMutation.mutateAsync({ status: 'WAITLISTED' });
        notifySuccess('L’inscription a été placée en liste d’attente.');
      } else if (pendingAction === 'cancel') {
        await cancelMutation.mutateAsync();
        notifySuccess('L’inscription a été annulée.');
      } else {
        await deleteMutation.mutateAsync(registration.id);
        notifySuccess('L’inscription a été supprimée.');
        onDeleted();
        return;
      }

      setPendingAction(null);
    } catch (error) {
      setActionError(getApiErrorMessage(error, 'L’opération n’a pas pu être réalisée.'));
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Organisation / Inscriptions"
        title={`${registration.participant.firstName} ${registration.participant.lastName}`}
        description={`${registration.event.name} · ${registration.ticket.name}`}
        backTo={{ to: '/registrations', label: 'Retour aux inscriptions' }}
        actions={
          canWrite || canViewCheckIns ? (
            <div className="flex flex-wrap gap-2">
              {canViewCheckIns ? (
                <LinkButton
                  to={`/check-ins?eventId=${encodeURIComponent(registration.eventId)}&participantId=${encodeURIComponent(registration.participant.id)}`}
                  variant="secondary"
                  icon={<ClipboardCheck aria-hidden="true" className="size-4" />}
                >
                  Check-ins
                </LinkButton>
              ) : null}
              {canWrite && !isCancelled ? (
                <Button
                  variant="secondary"
                  icon={<Ticket aria-hidden="true" className="size-4" />}
                  onClick={() => setTicketDialogOpen(true)}
                >
                  Changer le tarif
                </Button>
              ) : null}
            </div>
          ) : null
        }
      />

      <div className="flex flex-wrap items-center gap-2">
        <RegistrationStatusBadge status={registration.status} />
        <Badge tone="muted">{REGISTRATION_SOURCE_LABELS[registration.source]}</Badge>
        <span className="text-xs text-muted-foreground">
          Inscrit le {formatDateTime(registration.registeredAt)}
          {registration.cancelledAt === null
            ? ''
            : ` · Annulé le ${formatDateTime(registration.cancelledAt)}`}
        </span>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <div className="border-b border-border px-5 py-4">
            <h2 className="text-sm font-semibold text-foreground">Détail de l’inscription</h2>
          </div>
          <dl className="grid grid-cols-1 gap-x-6 gap-y-5 px-5 py-5 sm:grid-cols-2">
            <InfoRow label="Participant">
              <Link
                to={`/participants/${registration.participant.id}`}
                className="font-medium text-brand-700 underline-offset-4 hover:underline"
              >
                {registration.participant.firstName} {registration.participant.lastName}
              </Link>
              <div className="text-xs text-muted-foreground">{registration.participant.email}</div>
            </InfoRow>
            <InfoRow label="Événement">
              <Link
                to={`/events/${registration.event.id}`}
                className="font-medium text-brand-700 underline-offset-4 hover:underline"
              >
                {registration.event.name}
              </Link>
            </InfoRow>
            <InfoRow label="Tarif">
              {registration.ticket.name}
              <div className="text-xs text-muted-foreground">
                {formatCurrency(registration.ticket.priceAmount)}
              </div>
            </InfoRow>
            <InfoRow label="Statut">{REGISTRATION_STATUS_LABELS[registration.status]}</InfoRow>
            <InfoRow label="Source">
              {REGISTRATION_SOURCE_LABELS[registration.source]}
              {registration.sourceDetail === null ? null : (
                <div className="text-xs text-muted-foreground">{registration.sourceDetail}</div>
              )}
            </InfoRow>
            <InfoRow label="Inscrit le">{formatDateTime(registration.registeredAt)}</InfoRow>
            <InfoRow label="Annulé le">
              {registration.cancelledAt === null ? (
                <span className="text-muted-foreground">—</span>
              ) : (
                formatDateTime(registration.cancelledAt)
              )}
            </InfoRow>
            <InfoRow label="Dernière mise à jour">{formatDateTime(registration.updatedAt)}</InfoRow>
            <InfoRow label="Identifiant" className="sm:col-span-2">
              <span className="font-mono text-xs">{registration.id}</span>
            </InfoRow>
          </dl>
        </Card>

        <div className="space-y-6">
          <Card>
            <div className="border-b border-border px-5 py-4">
              <h2 className="text-sm font-semibold text-foreground">Gestion du statut</h2>
              <p className="mt-1 text-xs leading-5 text-muted-foreground">
                Les transitions affichées sont celles autorisées par le backend pour le statut
                actuel.
              </p>
            </div>
            <div className="flex flex-col gap-2 px-5 py-5">
              {!canWrite ? (
                <p className="text-sm text-muted-foreground">
                  Votre rôle ne permet pas de modifier les inscriptions.
                </p>
              ) : (
                <>
                  {canConfirm ? (
                    <Button
                      variant="secondary"
                      size="sm"
                      icon={<CheckCircle2 aria-hidden="true" className="size-4" />}
                      onClick={() => {
                        setActionError(null);
                        setPendingAction('confirm');
                      }}
                    >
                      Confirmer l’inscription
                    </Button>
                  ) : null}
                  {canWaitlist ? (
                    <Button
                      variant="secondary"
                      size="sm"
                      icon={<Clock aria-hidden="true" className="size-4" />}
                      onClick={() => {
                        setActionError(null);
                        setPendingAction('waitlist');
                      }}
                    >
                      Placer en liste d’attente
                    </Button>
                  ) : null}
                  {canCancel ? (
                    <Button
                      variant="danger-outline"
                      size="sm"
                      icon={<Ban aria-hidden="true" className="size-4" />}
                      onClick={() => {
                        setActionError(null);
                        setPendingAction('cancel');
                      }}
                    >
                      Annuler l’inscription
                    </Button>
                  ) : null}
                  {!canConfirm && !canWaitlist && !canCancel ? (
                    <p className="text-sm text-muted-foreground" role="status">
                      Aucune transition de statut n’est disponible pour cette inscription.
                    </p>
                  ) : null}
                  {canDelete ? (
                    <Button
                      variant="danger-outline"
                      size="sm"
                      icon={<Trash2 aria-hidden="true" className="size-4" />}
                      onClick={() => {
                        setActionError(null);
                        setPendingAction('delete');
                      }}
                    >
                      Supprimer l’inscription
                    </Button>
                  ) : null}
                </>
              )}
            </div>
          </Card>

          <Card>
            <div className="border-b border-border px-5 py-4">
              <h2 className="text-sm font-semibold text-foreground">Rappels</h2>
            </div>
            <ul className="list-inside list-disc space-y-2 px-5 py-5 text-xs leading-5 text-muted-foreground">
              <li>
                Le statut « Confirmée » n’est possible que depuis « En attente » ou « Liste
                d’attente ».
              </li>
              <li>
                La transition vers « Liste d’attente » n’est possible que depuis « En attente ».
              </li>
              <li>Une inscription annulée ne peut plus changer de statut.</li>
              <li>Le tarif doit toujours appartenir à l’événement de l’inscription.</li>
            </ul>
          </Card>
        </div>
      </div>

      <ConfirmDialog
        open={pendingAction !== null}
        title={pendingAction === null ? '' : ACTION_TITLES[pendingAction]}
        description={pendingAction === null ? '' : ACTION_DESCRIPTIONS[pendingAction]}
        confirmLabel={pendingAction === null ? 'Confirmer' : ACTION_CONFIRM_LABELS[pendingAction]}
        tone={pendingAction === 'cancel' || pendingAction === 'delete' ? 'danger' : 'default'}
        loading={pendingMutation.isPending}
        onConfirm={() => void confirmAction()}
        onClose={() => {
          if (!pendingMutation.isPending) {
            setPendingAction(null);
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

      {ticketDialogOpen ? (
        <RegistrationTicketDialog
          open
          organizationId={organizationId}
          registrationId={registration.id}
          eventId={registration.eventId}
          currentTicketId={registration.ticketId}
          onClose={() => setTicketDialogOpen(false)}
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

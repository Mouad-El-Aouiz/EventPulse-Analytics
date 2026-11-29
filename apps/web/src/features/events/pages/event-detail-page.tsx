import { useState, type ReactNode } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  BarChart3,
  CalendarClock,
  Check,
  ClipboardCheck,
  CreditCard,
  Pencil,
  Plus,
  Ticket,
  Trash2,
  UserCog,
  Users,
} from 'lucide-react';
import { PageHeader } from '@/components/layout/page-header';
import { EmptyState, ErrorState, PanelSkeleton } from '@/components/feedback/states';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/dialog';
import { LoadMoreFooter } from '@/components/ui/load-more';
import { Table, TableShell, TBody, Td, Th, THead, Tr } from '@/components/ui/table';
import { LinkButton } from '@/components/ui/link-button';
import { EventStatusBadge } from '@/components/domain/status-badges';
import { usePermissions } from '@/hooks/use-permissions';
import { getApiErrorMessage } from '@/lib/api/messages';
import { formatCurrency } from '@/lib/format/money';
import { formatDateRange, formatDateTime, formatUtcTimestamp } from '@/lib/format/dates';
import { EVENT_STATUS_LABELS, EVENT_TYPE_LABELS } from '@/lib/labels';
import { notifySuccess } from '@/stores/notification.store';
import { useSessionStore } from '@/stores/session.store';
import { useMembersQuery } from '@/features/organizations/hooks/use-organizations';
import type { EventTransitionAction, TicketView } from '../events.types';
import { EVENT_TRANSITION_TARGETS } from '../events.types';
import {
  useDeleteEventMutation,
  useDeleteTicketMutation,
  useEventQuery,
  useEventTicketsQuery,
  useTransitionEventMutation,
} from '../hooks/use-events';
import { EventManagerDialog } from '../components/event-manager-dialog';
import { EventTicketDialog } from '../components/event-ticket-dialog';

const TRANSITION_CONFIRM_LABELS: Record<EventTransitionAction, string> = {
  publish: 'Publier l’événement ?',
  start: 'Démarrer l’événement ?',
  complete: 'Terminer l’événement ?',
  archive: 'Archiver l’événement ?',
  cancel: 'Annuler l’événement ?',
};

const TRANSITION_DESCRIPTIONS: Record<EventTransitionAction, string> = {
  publish: 'L’événement passera au statut Publié et deviendra opérationnel.',
  start:
    'L’événement passera au statut En cours. Les check-ins deviennent possibles dans la fenêtre autorisée.',
  complete: 'L’événement passera au statut Terminé. Cette transition est définitive.',
  archive: 'L’événement passera au statut Archivé et ne sera plus opérationnel.',
  cancel:
    'L’événement sera annulé. Cette action est visible par les équipes et ne peut pas être annulée.',
};

export function EventDetailPage() {
  const { eventId = '' } = useParams<{ eventId: string }>();
  const navigate = useNavigate();
  const organizationId = useSessionStore((state) => state.activeOrganization?.id ?? '');
  const { can } = usePermissions();
  const canManage = can('events.manage');
  const canDelete = can('events.delete');
  const canAssign = can('events.assignManager');

  const eventQuery = useEventQuery(organizationId, eventId);
  const ticketsQuery = useEventTicketsQuery(organizationId, eventId, canManage);
  const membersQuery = useMembersQuery(organizationId, canAssign);
  const transitionMutation = useTransitionEventMutation(organizationId, eventId);
  const deleteEventMutation = useDeleteEventMutation(organizationId);
  const deleteTicketMutation = useDeleteTicketMutation(organizationId, eventId);

  const [pendingTransition, setPendingTransition] = useState<{
    action: EventTransitionAction;
    label: string;
  } | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [managerOpen, setManagerOpen] = useState(false);
  const [ticketDialog, setTicketDialog] = useState<{
    ticket: TicketView | null;
    key: string;
  } | null>(null);
  const [ticketToDelete, setTicketToDelete] = useState<TicketView | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  if (eventQuery.isPending) {
    return (
      <div className="space-y-6">
        <PageHeader
          eyebrow="Organisation / Événements"
          title="Événement"
          backTo={{ to: '/events', label: 'Retour aux événements' }}
        />
        <div className="rounded-xl border border-border bg-card p-5">
          <PanelSkeleton label="Chargement de l’événement" />
        </div>
      </div>
    );
  }

  if (eventQuery.isError || eventQuery.data === undefined) {
    return (
      <div className="space-y-6">
        <PageHeader
          eyebrow="Organisation / Événements"
          title="Événement"
          backTo={{ to: '/events', label: 'Retour aux événements' }}
        />
        <ErrorState
          message={getApiErrorMessage(eventQuery.error, 'L’événement n’a pas pu être chargé.')}
          onRetry={() => {
            void eventQuery.refetch();
          }}
          retrying={eventQuery.isFetching}
        />
      </div>
    );
  }

  const event = eventQuery.data;
  const transitions = EVENT_TRANSITION_TARGETS[event.status] ?? [];
  const deletable = event.status === 'DRAFT' || event.status === 'CANCELLED';
  const managerMember = membersQuery.data?.find(
    (member) => member.id === event.managerMembershipId,
  );
  const tickets = ticketsQuery.data?.pages.flatMap((page) => page.data) ?? [];

  async function confirmTransition(): Promise<void> {
    if (pendingTransition === null) {
      return;
    }

    try {
      await transitionMutation.mutateAsync(pendingTransition.action);
      notifySuccess(`Transition « ${pendingTransition.label} » appliquée.`);
      setPendingTransition(null);
      setActionError(null);
    } catch (error) {
      setActionError(getApiErrorMessage(error, 'La transition n’a pas pu être appliquée.'));
    }
  }

  async function confirmDeleteEvent(): Promise<void> {
    try {
      await deleteEventMutation.mutateAsync(event.id);
      notifySuccess('L’événement a été supprimé.');
      setDeleteOpen(false);
      navigate('/events');
    } catch (error) {
      setActionError(getApiErrorMessage(error, 'L’événement n’a pas pu être supprimé.'));
    }
  }

  async function confirmDeleteTicket(): Promise<void> {
    if (ticketToDelete === null) {
      return;
    }

    try {
      await deleteTicketMutation.mutateAsync(ticketToDelete.id);
      notifySuccess('Le tarif a été supprimé.');
      setTicketToDelete(null);
      setActionError(null);
    } catch (error) {
      setActionError(getApiErrorMessage(error, 'Le tarif n’a pas pu être supprimé.'));
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Organisation / Événements"
        title={event.name}
        description={formatDateRange(event.startAt, event.endAt, event.timezone)}
        backTo={{ to: '/events', label: 'Retour aux événements' }}
        actions={
          <>
            <LinkButton
              to={`/analytics/events/${event.id}`}
              variant="secondary"
              icon={<BarChart3 aria-hidden="true" className="size-4" />}
            >
              Analytics
            </LinkButton>
            {canManage ? (
              <LinkButton
                to={`/events/${event.id}/edit`}
                icon={<Pencil aria-hidden="true" className="size-4" />}
              >
                Modifier
              </LinkButton>
            ) : null}
          </>
        }
      />

      <div className="flex flex-wrap items-center gap-2">
        <EventStatusBadge status={event.status} />
        <Badge tone="muted" withDot={false}>
          {EVENT_TYPE_LABELS[event.type]}
        </Badge>
        <span className="text-xs text-muted-foreground">
          Dernière mise à jour : {formatUtcTimestamp(event.updatedAt)}
        </span>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          <Card>
            <div className="border-b border-border px-5 py-4">
              <h2 className="text-sm font-semibold text-foreground">Informations</h2>
            </div>
            <dl className="grid grid-cols-1 gap-x-6 gap-y-5 px-5 py-5 sm:grid-cols-2">
              <InfoRow label="Début">
                <span className="inline-flex items-center gap-1.5">
                  <CalendarClock aria-hidden="true" className="size-4 text-muted-foreground" />
                  {formatDateTime(event.startAt, event.timezone)}
                </span>
              </InfoRow>
              <InfoRow label="Fin">
                <span className="inline-flex items-center gap-1.5">
                  <CalendarClock aria-hidden="true" className="size-4 text-muted-foreground" />
                  {formatDateTime(event.endAt, event.timezone)}
                </span>
              </InfoRow>
              <InfoRow label="Fuseau horaire">{event.timezone}</InfoRow>
              <InfoRow label="Lieu">
                {event.location === null || event.location.trim().length === 0
                  ? 'Non renseigné'
                  : event.location}
              </InfoRow>
              <InfoRow label="Fenêtre de check-in">
                {`${event.checkInOpensOffsetMinutes} min avant le début → ${event.checkInClosesOffsetMinutes} min après la fin`}
              </InfoRow>
              <InfoRow label="Identifiant">{event.id}</InfoRow>
              <InfoRow label="Description" className="sm:col-span-2">
                {event.description === null || event.description.trim().length === 0 ? (
                  <span className="text-muted-foreground">Aucune description.</span>
                ) : (
                  <span className="whitespace-pre-line">{event.description}</span>
                )}
              </InfoRow>
            </dl>
          </Card>

          {canManage ? (
            <Card>
              <div className="flex flex-col gap-3 border-b border-border px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="text-sm font-semibold text-foreground">Tarifs</h2>
                  <p className="mt-1 text-xs leading-5 text-muted-foreground">
                    Les tarifs servent de référence aux inscriptions et aux transactions.
                  </p>
                </div>
                <Button
                  size="sm"
                  icon={<Plus aria-hidden="true" className="size-4" />}
                  onClick={() => setTicketDialog({ ticket: null, key: `new-${Date.now()}` })}
                >
                  Ajouter un tarif
                </Button>
              </div>

              {ticketsQuery.isPending ? (
                <div className="px-5 py-6">
                  <PanelSkeleton rows={3} label="Chargement des tarifs" />
                </div>
              ) : ticketsQuery.isError ? (
                <div className="px-5 py-6">
                  <ErrorState
                    title="Tarifs indisponibles"
                    message={getApiErrorMessage(
                      ticketsQuery.error,
                      'Les tarifs n’ont pas pu être chargés.',
                    )}
                    onRetry={() => {
                      void ticketsQuery.refetch();
                    }}
                    retrying={ticketsQuery.isFetching}
                    compact
                  />
                </div>
              ) : tickets.length === 0 ? (
                <div className="px-5 py-6">
                  <EmptyState
                    title="Aucun tarif"
                    description="Ajoutez au moins un tarif pour permettre la création d’inscriptions payantes."
                    compact
                    icon={<Ticket aria-hidden="true" className="size-5" strokeWidth={1.5} />}
                    action={
                      <Button
                        size="sm"
                        onClick={() => setTicketDialog({ ticket: null, key: `new-${Date.now()}` })}
                      >
                        Ajouter un tarif
                      </Button>
                    }
                  />
                </div>
              ) : (
                <>
                  <TableShell>
                    <Table className="min-w-[560px]">
                      <THead>
                        <tr>
                          <Th>Nom</Th>
                          <Th>Prix</Th>
                          <Th>Modifié le</Th>
                          <Th className="text-right">Actions</Th>
                        </tr>
                      </THead>
                      <TBody>
                        {tickets.map((ticket) => (
                          <Tr key={ticket.id}>
                            <Td className="font-medium">{ticket.name}</Td>
                            <Td>{formatCurrency(ticket.priceAmount)}</Td>
                            <Td className="text-xs text-muted-foreground">
                              {formatUtcTimestamp(ticket.updatedAt)}
                            </Td>
                            <Td>
                              <div className="flex justify-end gap-1">
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() =>
                                    setTicketDialog({
                                      ticket,
                                      key: `edit-${ticket.id}-${Date.now()}`,
                                    })
                                  }
                                >
                                  Modifier
                                </Button>
                                {canDelete ? (
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    className="text-danger hover:bg-danger-soft"
                                    onClick={() => {
                                      setActionError(null);
                                      setTicketToDelete(ticket);
                                    }}
                                  >
                                    Supprimer
                                  </Button>
                                ) : null}
                              </div>
                            </Td>
                          </Tr>
                        ))}
                      </TBody>
                    </Table>
                  </TableShell>
                  <LoadMoreFooter
                    hasNextPage={ticketsQuery.hasNextPage}
                    isFetchingNextPage={ticketsQuery.isFetchingNextPage}
                    onLoadMore={() => {
                      void ticketsQuery.fetchNextPage();
                    }}
                    loadedCount={tickets.length}
                    itemLabel="tarif"
                  />
                </>
              )}
            </Card>
          ) : null}
        </div>

        <div className="space-y-6">
          <Card>
            <div className="border-b border-border px-5 py-4">
              <h2 className="text-sm font-semibold text-foreground">Cycle de vie</h2>
              <p className="mt-1 text-xs leading-5 text-muted-foreground">
                Statut actuel : {EVENT_STATUS_LABELS[event.status]}.
              </p>
            </div>
            <div className="space-y-4 px-5 py-5">
              {canManage ? (
                transitions.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    Aucune transition n’est disponible depuis ce statut.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {transitions.map((transition) => (
                      <Button
                        key={transition.action}
                        size="sm"
                        variant={transition.action === 'cancel' ? 'danger-outline' : 'secondary'}
                        icon={
                          transition.action === 'cancel' ? (
                            <Trash2 aria-hidden="true" className="size-4" />
                          ) : (
                            <Check aria-hidden="true" className="size-4" />
                          )
                        }
                        onClick={() => {
                          setActionError(null);
                          setPendingTransition(transition);
                        }}
                      >
                        {transition.label}
                      </Button>
                    ))}
                  </div>
                )
              ) : (
                <p className="text-sm text-muted-foreground">
                  Votre rôle ne permet pas de modifier le cycle de vie de l’événement.
                </p>
              )}

              {canDelete && deletable ? (
                <div className="border-t border-border pt-4">
                  <Button
                    variant="danger-outline"
                    size="sm"
                    icon={<Trash2 aria-hidden="true" className="size-4" />}
                    onClick={() => {
                      setActionError(null);
                      setDeleteOpen(true);
                    }}
                  >
                    Supprimer l’événement
                  </Button>
                </div>
              ) : null}
            </div>
          </Card>

          <Card>
            <div className="flex items-start justify-between gap-3 border-b border-border px-5 py-4">
              <div>
                <h2 className="text-sm font-semibold text-foreground">Responsable</h2>
                <p className="mt-1 text-xs leading-5 text-muted-foreground">
                  {event.managerMembershipId === null
                    ? 'Aucun responsable affecté.'
                    : managerMember === undefined
                      ? 'Un responsable est affecté à cet événement.'
                      : `${managerMember.displayName} — ${managerMember.email}`}
                </p>
              </div>
              {canAssign ? (
                <Button
                  variant="secondary"
                  size="sm"
                  icon={<UserCog aria-hidden="true" className="size-4" />}
                  onClick={() => setManagerOpen(true)}
                >
                  Affecter
                </Button>
              ) : null}
            </div>
            <div className="px-5 py-4 text-xs leading-5 text-muted-foreground">
              Le responsable événement ne voit que les événements qui lui sont affectés.
            </div>
          </Card>

          <Card>
            <div className="border-b border-border px-5 py-4">
              <h2 className="text-sm font-semibold text-foreground">Accès rapides</h2>
            </div>
            <nav
              className="flex flex-col gap-1 px-3 py-3"
              aria-label="Accès rapides de l’événement"
            >
              <QuickLink
                to={`/registrations?eventId=${event.id}`}
                icon={<Ticket className="size-4" />}
              >
                Inscriptions de l’événement
              </QuickLink>
              <QuickLink
                to={`/participants?eventId=${event.id}`}
                icon={<Users className="size-4" />}
              >
                Participants
              </QuickLink>
              <QuickLink
                to={`/payments?eventId=${event.id}`}
                icon={<CreditCard className="size-4" />}
              >
                Paiements et remboursements
              </QuickLink>
              <QuickLink
                to={`/check-ins?eventId=${event.id}`}
                icon={<ClipboardCheck className="size-4" />}
              >
                Check-ins
              </QuickLink>
            </nav>
          </Card>
        </div>
      </div>

      <ConfirmDialog
        open={pendingTransition !== null}
        title={
          pendingTransition === null ? '' : TRANSITION_CONFIRM_LABELS[pendingTransition.action]
        }
        description={
          pendingTransition === null ? '' : TRANSITION_DESCRIPTIONS[pendingTransition.action]
        }
        confirmLabel={pendingTransition?.label ?? 'Confirmer'}
        tone={pendingTransition?.action === 'cancel' ? 'danger' : 'default'}
        loading={transitionMutation.isPending}
        onConfirm={() => void confirmTransition()}
        onClose={() => {
          if (!transitionMutation.isPending) {
            setPendingTransition(null);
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

      <ConfirmDialog
        open={deleteOpen}
        title="Supprimer l’événement ?"
        description="Cette action est définitive. Un événement ne peut être supprimé que s’il est au statut brouillon ou annulé et qu’il ne possède aucune inscription."
        confirmLabel="Supprimer"
        tone="danger"
        loading={deleteEventMutation.isPending}
        onConfirm={() => void confirmDeleteEvent()}
        onClose={() => {
          if (!deleteEventMutation.isPending) {
            setDeleteOpen(false);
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

      <ConfirmDialog
        open={ticketToDelete !== null}
        title="Supprimer le tarif ?"
        description={
          ticketToDelete === null
            ? ''
            : `Le tarif « ${ticketToDelete.name} » sera supprimé. Un tarif utilisé par une inscription ne peut pas être supprimé.`
        }
        confirmLabel="Supprimer"
        tone="danger"
        loading={deleteTicketMutation.isPending}
        onConfirm={() => void confirmDeleteTicket()}
        onClose={() => {
          if (!deleteTicketMutation.isPending) {
            setTicketToDelete(null);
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

      {managerOpen ? (
        <EventManagerDialog
          open
          organizationId={organizationId}
          event={event}
          onClose={() => setManagerOpen(false)}
        />
      ) : null}

      {ticketDialog === null ? null : (
        <EventTicketDialog
          key={ticketDialog.key}
          open
          organizationId={organizationId}
          eventId={event.id}
          ticket={ticketDialog.ticket}
          onClose={() => setTicketDialog(null)}
        />
      )}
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

function QuickLink({ to, icon, children }: { to: string; icon: ReactNode; children: ReactNode }) {
  return (
    <Link
      to={to}
      className="flex items-center gap-2 rounded-md px-2 py-2 text-sm text-foreground transition-colors hover:bg-muted"
    >
      <span className="text-muted-foreground" aria-hidden="true">
        {icon}
      </span>
      {children}
    </Link>
  );
}

import { useState, type ReactNode } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { GitMerge, Pencil, ShieldOff, Trash2, UserRoundX, Users } from 'lucide-react';
import { PageHeader } from '@/components/layout/page-header';
import { EmptyState, ErrorState, PanelSkeleton } from '@/components/feedback/states';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/dialog';
import { LoadMoreFooter } from '@/components/ui/load-more';
import { LinkButton } from '@/components/ui/link-button';
import { Table, TableShell, TBody, Td, Th, THead, Tr } from '@/components/ui/table';
import { RegistrationStatusBadge } from '@/components/domain/status-badges';
import { useEventScope } from '@/hooks/use-event-scope';
import { usePermissions } from '@/hooks/use-permissions';
import { getApiErrorMessage } from '@/lib/api/messages';
import { formatDateTime } from '@/lib/format/dates';
import { GENDER_LABELS } from '@/lib/labels';
import { notifySuccess } from '@/stores/notification.store';
import { useSessionStore } from '@/stores/session.store';
import {
  useAnonymizeParticipantMutation,
  useDeleteParticipantMutation,
  useEraseParticipantMutation,
  useParticipantQuery,
  useParticipantRegistrationsQuery,
} from '../hooks/use-participants';
import { ParticipantMergeDialog } from '../components/participant-merge-dialog';

type PendingAction = 'delete' | 'anonymize' | 'erase';

const ACTION_TITLES: Record<PendingAction, string> = {
  delete: 'Supprimer le participant ?',
  anonymize: 'Anonymiser le participant ?',
  erase: 'Effacer définitivement le participant ?',
};

const ACTION_CONFIRM_LABELS: Record<PendingAction, string> = {
  delete: 'Supprimer',
  anonymize: 'Anonymiser',
  erase: 'Effacer',
};

export function ParticipantDetailPage() {
  const { participantId = '' } = useParams<{ participantId: string }>();
  const navigate = useNavigate();
  const organizationId = useSessionStore((state) => state.activeOrganization?.id ?? '');
  const role = useSessionStore((state) => state.activeOrganization?.role ?? null);
  const { can } = usePermissions();
  const { eventId } = useEventScope();
  const isEventManager = role === 'EVENT_MANAGER';
  const registrationsEnabled = !isEventManager || eventId.length > 0;

  const participantQuery = useParticipantQuery(organizationId, participantId);
  const registrationsQuery = useParticipantRegistrationsQuery(
    organizationId,
    participantId,
    eventId.length > 0 ? { eventId } : {},
    registrationsEnabled,
  );
  const deleteMutation = useDeleteParticipantMutation(organizationId);
  const anonymizeMutation = useAnonymizeParticipantMutation(organizationId, participantId);
  const eraseMutation = useEraseParticipantMutation(organizationId);

  const [pendingAction, setPendingAction] = useState<PendingAction | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [mergeOpen, setMergeOpen] = useState(false);

  if (participantQuery.isPending) {
    return (
      <div className="space-y-6">
        <PageHeader
          eyebrow="Organisation / Participants"
          title="Participant"
          backTo={{ to: '/participants', label: 'Retour aux participants' }}
        />
        <div className="rounded-xl border border-border bg-card p-5">
          <PanelSkeleton label="Chargement du participant" />
        </div>
      </div>
    );
  }

  if (participantQuery.isError || participantQuery.data === undefined) {
    return (
      <div className="space-y-6">
        <PageHeader
          eyebrow="Organisation / Participants"
          title="Participant"
          backTo={{ to: '/participants', label: 'Retour aux participants' }}
        />
        <ErrorState
          message={getApiErrorMessage(
            participantQuery.error,
            'Le participant n’a pas pu être chargé ou n’est pas accessible avec votre rôle.',
          )}
          onRetry={() => {
            void participantQuery.refetch();
          }}
          retrying={participantQuery.isFetching}
        />
      </div>
    );
  }

  const participant = participantQuery.data;
  const registrations = registrationsQuery.data?.pages.flatMap((page) => page.data) ?? [];
  const fullName = `${participant.firstName} ${participant.lastName}`.trim();
  const isActive =
    participant.anonymizedAt === null &&
    participant.erasedAt === null &&
    participant.mergedIntoParticipantId === null;
  const canAdmin = can('participants.admin');
  const location = [participant.city, participant.region, participant.country]
    .filter((value): value is string => value !== null && value.length > 0)
    .join(', ');
  const pendingMutation =
    pendingAction === 'delete'
      ? deleteMutation
      : pendingAction === 'anonymize'
        ? anonymizeMutation
        : eraseMutation;

  async function confirmAction(): Promise<void> {
    if (pendingAction === null) {
      return;
    }

    setActionError(null);

    try {
      if (pendingAction === 'delete') {
        await deleteMutation.mutateAsync(participant.id);
        notifySuccess('Le participant a été supprimé.');
        navigate('/participants');
        return;
      }

      if (pendingAction === 'anonymize') {
        await anonymizeMutation.mutateAsync();
        notifySuccess('Le participant a été anonymisé.');
        setPendingAction(null);
        return;
      }

      await eraseMutation.mutateAsync(participant.id);
      notifySuccess('Le participant a été effacé.');
      navigate('/participants');
    } catch (error) {
      setActionError(getApiErrorMessage(error, 'L’opération n’a pas pu être réalisée.'));
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Organisation / Participants"
        title={fullName}
        description={participant.email}
        backTo={{ to: '/participants', label: 'Retour aux participants' }}
        actions={
          <>
            {can('participants.write') && isActive ? (
              <LinkButton
                to={`/participants/${participant.id}/edit`}
                icon={<Pencil aria-hidden="true" className="size-4" />}
              >
                Modifier
              </LinkButton>
            ) : null}
          </>
        }
      />

      <div className="flex flex-wrap items-center gap-2">
        {participant.anonymizedAt !== null ? <Badge tone="warning">Anonymisé</Badge> : null}
        {participant.mergedIntoParticipantId !== null ? <Badge tone="muted">Fusionné</Badge> : null}
        {participant.erasedAt !== null ? <Badge tone="danger">Effacé</Badge> : null}
        {isActive ? <Badge tone="success">Actif</Badge> : null}
        <span className="text-xs text-muted-foreground">
          Créé le {formatDateTime(participant.createdAt)} · Mis à jour le{' '}
          {formatDateTime(participant.updatedAt)}
        </span>
      </div>

      {participant.anonymizedAt !== null ? (
        <div
          className="rounded-lg border border-warning-border bg-warning-soft px-4 py-3 text-sm text-warning"
          role="status"
        >
          Les données personnelles de ce participant ont été anonymisées.
        </div>
      ) : null}

      {participant.mergedIntoParticipantId !== null ? (
        <div
          className="rounded-lg border border-border bg-muted px-4 py-3 text-sm text-foreground"
          role="status"
        >
          Cette fiche a été fusionnée dans{' '}
          <Link
            className="font-medium underline underline-offset-4"
            to={`/participants/${participant.mergedIntoParticipantId}`}
          >
            un autre participant
          </Link>
          .
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <div className="border-b border-border px-5 py-4">
            <h2 className="text-sm font-semibold text-foreground">Fiche participant</h2>
          </div>
          <dl className="grid grid-cols-1 gap-x-6 gap-y-5 px-5 py-5 sm:grid-cols-2">
            <InfoRow label="Prénom">{participant.firstName}</InfoRow>
            <InfoRow label="Nom">{participant.lastName}</InfoRow>
            <InfoRow label="E-mail">{participant.email}</InfoRow>
            <InfoRow label="Téléphone">
              {participant.phone ?? <span className="text-muted-foreground">Non renseigné</span>}
            </InfoRow>
            <InfoRow label="Année de naissance">
              {participant.birthYear === null ? (
                <span className="text-muted-foreground">Non renseignée</span>
              ) : (
                participant.birthYear
              )}
            </InfoRow>
            <InfoRow label="Genre">
              {participant.gender === null ? (
                <span className="text-muted-foreground">Non renseigné</span>
              ) : (
                GENDER_LABELS[participant.gender]
              )}
            </InfoRow>
            <InfoRow label="Localisation" className="sm:col-span-2">
              {location.length === 0 ? (
                <span className="text-muted-foreground">Non renseignée</span>
              ) : (
                location
              )}
            </InfoRow>
            <InfoRow label="Identifiant" className="sm:col-span-2">
              <span className="font-mono text-xs">{participant.id}</span>
            </InfoRow>
            {participant.mergedIntoParticipantId === null ? null : (
              <InfoRow label="Fusionné dans" className="sm:col-span-2">
                <span className="font-mono text-xs">{participant.mergedIntoParticipantId}</span>
              </InfoRow>
            )}
          </dl>
        </Card>

        <div className="space-y-6">
          <Card>
            <div className="border-b border-border px-5 py-4">
              <h2 className="text-sm font-semibold text-foreground">Opérations sensibles</h2>
              <p className="mt-1 text-xs leading-5 text-muted-foreground">
                Réservées aux administrateurs. Chaque action est confirmée et journalisée par le
                backend.
              </p>
            </div>
            <div className="flex flex-col gap-2 px-5 py-5">
              {!canAdmin ? (
                <p className="text-sm text-muted-foreground">
                  Votre rôle ne permet pas les opérations de fusion, anonymisation ou effacement.
                </p>
              ) : (
                <>
                  {isActive ? (
                    <Button
                      variant="secondary"
                      size="sm"
                      icon={<GitMerge aria-hidden="true" className="size-4" />}
                      onClick={() => setMergeOpen(true)}
                    >
                      Fusionner avec un autre participant
                    </Button>
                  ) : null}
                  {participant.anonymizedAt === null && participant.erasedAt === null ? (
                    <Button
                      variant="secondary"
                      size="sm"
                      icon={<ShieldOff aria-hidden="true" className="size-4" />}
                      onClick={() => {
                        setActionError(null);
                        setPendingAction('anonymize');
                      }}
                    >
                      Anonymiser les données
                    </Button>
                  ) : null}
                  {participant.erasedAt === null && participant.mergedIntoParticipantId === null ? (
                    <Button
                      variant="danger-outline"
                      size="sm"
                      icon={<UserRoundX aria-hidden="true" className="size-4" />}
                      onClick={() => {
                        setActionError(null);
                        setPendingAction('erase');
                      }}
                    >
                      Effacer définitivement
                    </Button>
                  ) : null}
                  {participant.mergedIntoParticipantId === null && participant.erasedAt === null ? (
                    <Button
                      variant="danger-outline"
                      size="sm"
                      icon={<Trash2 aria-hidden="true" className="size-4" />}
                      onClick={() => {
                        setActionError(null);
                        setPendingAction('delete');
                      }}
                    >
                      Supprimer la fiche
                    </Button>
                  ) : null}
                </>
              )}
            </div>
          </Card>

          <Card>
            <div className="border-b border-border px-5 py-4">
              <h2 className="text-sm font-semibold text-foreground">Inscriptions</h2>
              <p className="mt-1 text-xs leading-5 text-muted-foreground">
                {isEventManager
                  ? 'Filtrées sur l’événement sélectionné dans l’en-tête.'
                  : 'Toutes les inscriptions du participant dans l’organisation.'}
              </p>
            </div>

            {!registrationsEnabled ? (
              <div className="px-5 py-5">
                <p className="text-sm text-muted-foreground" role="status">
                  Sélectionnez un événement dans l’en-tête pour consulter les inscriptions.
                </p>
              </div>
            ) : registrationsQuery.isPending ? (
              <div className="px-5 py-5">
                <PanelSkeleton rows={3} label="Chargement des inscriptions" />
              </div>
            ) : registrationsQuery.isError ? (
              <div className="px-5 py-5">
                <ErrorState
                  title="Inscriptions indisponibles"
                  message={getApiErrorMessage(
                    registrationsQuery.error,
                    'Les inscriptions n’ont pas pu être chargées.',
                  )}
                  onRetry={() => {
                    void registrationsQuery.refetch();
                  }}
                  retrying={registrationsQuery.isFetching}
                  compact
                />
              </div>
            ) : registrations.length === 0 ? (
              <div className="px-5 py-5">
                <EmptyState
                  title="Aucune inscription"
                  description="Ce participant n’a aucune inscription dans le périmètre affiché."
                  compact
                  icon={<Users aria-hidden="true" className="size-5" strokeWidth={1.5} />}
                />
              </div>
            ) : (
              <>
                <TableShell>
                  <Table className="min-w-[620px]">
                    <THead>
                      <tr>
                        <Th>Événement</Th>
                        <Th>Tarif</Th>
                        <Th>Statut</Th>
                        <Th>Inscrit le</Th>
                      </tr>
                    </THead>
                    <TBody>
                      {registrations.map((registration) => (
                        <Tr key={registration.id}>
                          <Td>
                            <Link
                              to={`/registrations/${registration.id}`}
                              className="font-medium text-foreground underline-offset-4 hover:text-brand-700 hover:underline"
                            >
                              {registration.eventName}
                            </Link>
                          </Td>
                          <Td>{registration.ticketName}</Td>
                          <Td>
                            <RegistrationStatusBadge status={registration.status} />
                          </Td>
                          <Td className="text-xs text-muted-foreground">
                            {formatDateTime(registration.registeredAt)}
                          </Td>
                        </Tr>
                      ))}
                    </TBody>
                  </Table>
                </TableShell>
                <div className="px-5 pb-5">
                  <LoadMoreFooter
                    hasNextPage={registrationsQuery.hasNextPage}
                    isFetchingNextPage={registrationsQuery.isFetchingNextPage}
                    onLoadMore={() => {
                      void registrationsQuery.fetchNextPage();
                    }}
                    loadedCount={registrations.length}
                    itemLabel="inscription"
                  />
                </div>
              </>
            )}
          </Card>
        </div>
      </div>

      <ConfirmDialog
        open={pendingAction !== null}
        title={pendingAction === null ? '' : ACTION_TITLES[pendingAction]}
        description={
          pendingAction === 'delete'
            ? 'La fiche sera désactivée. Le backend refuse la suppression si des règles de conservation l’interdisent.'
            : pendingAction === 'anonymize'
              ? 'Les nom, e-mail, téléphone et données démographiques seront remplacés. Cette opération est journalisée.'
              : 'Les données personnelles seront effacées. Si des références financières existent, le backend remplace les données par une fiche anonymisée au lieu de supprimer la ligne.'
        }
        confirmLabel={pendingAction === null ? 'Confirmer' : ACTION_CONFIRM_LABELS[pendingAction]}
        tone="danger"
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

      {mergeOpen ? (
        <ParticipantMergeDialog
          organizationId={organizationId}
          participant={participant}
          onClose={() => setMergeOpen(false)}
          onMerged={(targetId) => {
            setMergeOpen(false);
            navigate(`/participants/${targetId}`);
          }}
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

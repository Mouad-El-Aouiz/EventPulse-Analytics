import { useMemo, useState } from 'react';
import { Search, ShieldCheck, UserPlus, Users } from 'lucide-react';
import { PageHeader } from '@/components/layout/page-header';
import { EmptyState, ErrorState, PanelSkeleton } from '@/components/feedback/states';
import { Button } from '@/components/ui/button';
import { Card, CardHeader } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Tabs } from '@/components/ui/tabs';
import { ConfirmDialog } from '@/components/ui/dialog';
import {
  useCreateInvitationMutation,
  useInvitationsQuery,
  useMembersQuery,
  useRemoveMemberMutation,
  useRevokeInvitationMutation,
  useUpdateMemberMutation,
  useResendInvitationMutation,
} from '@/features/organizations/hooks/use-organizations';
import type {
  InvitationCreatePayload,
  InvitationView,
  MembershipUpdatePayload,
  MembershipView,
} from '@/features/organizations/organizations.types';
import { notifySuccess } from '@/stores/notification.store';
import { useSessionStore } from '@/stores/session.store';
import { InvitationCreateDialog } from '../components/invitation-create-dialog';
import { InvitationsTable } from '../components/invitations-table';
import { MemberEditDialog } from '../components/member-edit-dialog';
import { MembersTable } from '../components/members-table';
import { getAdminErrorMessage } from '../utils/admin-errors';

type MembersTab = 'members' | 'invitations';

export function AdminMembersPage() {
  const organization = useSessionStore((state) => state.activeOrganization);
  const user = useSessionStore((state) => state.user);
  const organizationId = organization?.id ?? '';
  const actorRole = organization?.role ?? 'VIEWER';
  const currentUserId = user?.id ?? '';

  const [tab, setTab] = useState<MembersTab>('members');
  const [search, setSearch] = useState('');
  const [editingMember, setEditingMember] = useState<MembershipView | null>(null);
  const [removeTarget, setRemoveTarget] = useState<MembershipView | null>(null);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [revokeTarget, setRevokeTarget] = useState<InvitationView | null>(null);
  const [updateError, setUpdateError] = useState<string | null>(null);
  const [removeError, setRemoveError] = useState<string | null>(null);
  const [createError, setCreateError] = useState<string | null>(null);
  const [revokeError, setRevokeError] = useState<string | null>(null);
  const [resendError, setResendError] = useState<string | null>(null);

  const membersQuery = useMembersQuery(organizationId, organizationId.length > 0);
  const invitationsQuery = useInvitationsQuery(organizationId, organizationId.length > 0);
  const updateMutation = useUpdateMemberMutation(organizationId);
  const removeMutation = useRemoveMemberMutation(organizationId);
  const createInvitationMutation = useCreateInvitationMutation(organizationId);
  const resendInvitationMutation = useResendInvitationMutation(organizationId);
  const revokeInvitationMutation = useRevokeInvitationMutation(organizationId);

  const members = useMemo(() => membersQuery.data ?? [], [membersQuery.data]);
  const invitations = useMemo(() => invitationsQuery.data ?? [], [invitationsQuery.data]);
  const pendingInvitations = invitations.filter(
    (invitation) => invitation.status === 'PENDING',
  ).length;

  const filteredMembers = useMemo(() => {
    const needle = search.trim().toLowerCase();

    if (needle.length === 0) {
      return members;
    }

    return members.filter(
      (member) =>
        member.displayName.toLowerCase().includes(needle) ||
        member.email.toLowerCase().includes(needle),
    );
  }, [members, search]);

  function handleUpdate(membershipId: string, payload: MembershipUpdatePayload): void {
    setUpdateError(null);

    updateMutation.mutate(
      { membershipId, payload },
      {
        onSuccess: () => {
          const self = editingMember?.userId === currentUserId;

          notifySuccess(
            self
              ? 'Votre accès a été mis à jour. Reconnectez-vous si vos droits ne sont pas actualisés.'
              : 'Le membre a été mis à jour.',
          );
          setEditingMember(null);
        },
        onError: (error) => {
          setUpdateError(getAdminErrorMessage(error, 'Le membre n’a pas pu être mis à jour.'));
        },
      },
    );
  }

  function handleRemove(): void {
    if (removeTarget === null) {
      return;
    }

    setRemoveError(null);
    removeMutation.mutate(removeTarget.id, {
      onSuccess: () => {
        notifySuccess(`${removeTarget.displayName} a été désactivé et retiré de l’organisation.`);
        setRemoveTarget(null);
      },
      onError: (error) => {
        setRemoveError(getAdminErrorMessage(error, 'Le membre n’a pas pu être retiré.'));
      },
    });
  }

  function handleCreateInvitation(payload: InvitationCreatePayload): void {
    setCreateError(null);
    createInvitationMutation.mutate(payload, {
      onSuccess: () => {
        notifySuccess(
          `L’invitation pour ${payload.email} a été créée et mise en file d’envoi.`,
        );
        setInviteOpen(false);
      },
      onError: (error) => {
        setCreateError(
          getAdminErrorMessage(error, 'L’invitation n’a pas pu être créée.'),
        );
      },
    });
  }

  function handleRevokeInvitation(): void {
    if (revokeTarget === null) {
      return;
    }

    setRevokeError(null);
    revokeInvitationMutation.mutate(revokeTarget.id, {
      onSuccess: () => {
        notifySuccess(`L’invitation de ${revokeTarget.email} a été révoquée.`);
        setRevokeTarget(null);
      },
      onError: (error) => {
        setRevokeError(getAdminErrorMessage(error, 'L’invitation n’a pas pu être révoquée.'));
      },
    });
  }

  function handleResendInvitation(invitation: InvitationView): void {
    setResendError(null);

    resendInvitationMutation.mutate(invitation.id, {
      onSuccess: () => {
        notifySuccess(
          `Le renvoi de l’invitation à ${invitation.email} a été mis en file d’envoi.`,
        );
      },
      onError: (error) => {
        setResendError(
          getAdminErrorMessage(error, 'Le renvoi de l’invitation a échoué.'),
        );
      },
    });
  }

  if (organizationId.length === 0) {
    return (
      <div className="space-y-6">
        <PageHeader
          eyebrow="Administration"
          title="Membres & rôles"
          description="Gérez les accès et les invitations de l’organisation active."
        />
        <EmptyState
          title="Aucune organisation active"
          description="Sélectionnez une organisation pour gérer ses membres."
          icon={<ShieldCheck aria-hidden="true" className="size-5" strokeWidth={1.5} />}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Administration"
        title="Membres & rôles"
        description="Consultez les membres, ajustez leurs rôles et leur statut, invitez de nouvelles personnes et révoquez les invitations en attente. Le backend reste l’autorité sur les restrictions OWNER/ADMIN et la protection du dernier propriétaire."
      />

      <Tabs
        items={[
          { id: 'members', label: 'Membres', badge: String(members.length) },
          {
            id: 'invitations',
            label: 'Invitations',
            badge: String(pendingInvitations),
          },
        ]}
        value={tab}
        onChange={(value) => setTab(value as MembersTab)}
        label="Sections d’administration des accès"
      >
        {tab === 'members' ? (
          <Card>
            <CardHeader
              title="Membres de l’organisation"
              description="La liste est fournie par le backend sans pagination. La recherche ci-dessous filtre localement cette collection."
              action={
                <div className="relative w-full sm:w-64">
                  <Search
                    aria-hidden="true"
                    className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                  />
                  <Input
                    aria-label="Rechercher un membre"
                    className="pl-8"
                    value={search}
                    placeholder="Nom ou email"
                    onChange={(event) => setSearch(event.target.value)}
                  />
                </div>
              }
            />

            {membersQuery.isPending ? (
              <div className="p-5">
                <PanelSkeleton label="Chargement des membres" />
              </div>
            ) : membersQuery.isError ? (
              <div className="p-5">
                <ErrorState
                  title="Membres indisponibles"
                  message={getAdminErrorMessage(
                    membersQuery.error,
                    'La liste des membres n’a pas pu être chargée.',
                  )}
                  onRetry={() => {
                    void membersQuery.refetch();
                  }}
                  retrying={membersQuery.isFetching}
                />
              </div>
            ) : members.length === 0 ? (
              <div className="p-5">
                <EmptyState
                  title="Aucun membre"
                  description="Aucun membre n’est rattaché à cette organisation."
                  icon={<Users aria-hidden="true" className="size-5" strokeWidth={1.5} />}
                />
              </div>
            ) : filteredMembers.length === 0 ? (
              <div className="p-5">
                <EmptyState
                  title="Aucun membre ne correspond à la recherche"
                  description="Effacez la recherche pour afficher tous les membres."
                  icon={<Search aria-hidden="true" className="size-5" strokeWidth={1.5} />}
                  action={
                    <Button variant="secondary" size="sm" onClick={() => setSearch('')}>
                      Effacer la recherche
                    </Button>
                  }
                />
              </div>
            ) : (
              <MembersTable
                members={filteredMembers}
                allMembers={members}
                currentUserId={currentUserId}
                actorRole={actorRole}
                onEdit={(member) => {
                  setUpdateError(null);
                  setEditingMember(member);
                }}
                onRemove={(member) => {
                  setRemoveError(null);
                  setRemoveTarget(member);
                }}
              />
            )}
          </Card>
        ) : (
          <Card>
            <CardHeader
              title="Invitations"
              description="Consultez les invitations, suivez leur livraison par email, renvoyez celles dont l'envoi a échoué et révoquez les invitations en attente."
              action={
                <Button
                  size="sm"
                  icon={<UserPlus className="size-3.5" />}
                  onClick={() => {
                    setCreateError(null);
                    setInviteOpen(true);
                  }}
                >
                  Inviter un membre
                </Button>
              }
            />

            {invitationsQuery.isPending ? (
              <div className="p-5">
                <PanelSkeleton label="Chargement des invitations" />
              </div>
            ) : invitationsQuery.isError ? (
              <div className="p-5">
                <ErrorState
                  title="Invitations indisponibles"
                  message={getAdminErrorMessage(
                    invitationsQuery.error,
                    'La liste des invitations n’a pas pu être chargée.',
                  )}
                  onRetry={() => {
                    void invitationsQuery.refetch();
                  }}
                  retrying={invitationsQuery.isFetching}
                />
              </div>
            ) : invitations.length === 0 ? (
              <div className="p-5">
                <EmptyState
                  title="Aucune invitation"
                  description="Invitez un collègue pour lui donner accès à l’organisation."
                  icon={<UserPlus aria-hidden="true" className="size-5" strokeWidth={1.5} />}
                />
              </div>
            ) : (
              <>
                {resendError !== null && (
                  <div className="px-5 pb-4">
                    <ErrorState
                      title="Échec du renvoi"
                      message={resendError}
                    />
                  </div>
                )}

                <InvitationsTable
                  invitations={invitations}
                  isRevoking={revokeInvitationMutation.isPending}
                  isResending={resendInvitationMutation.isPending}
                  canResend={actorRole === 'OWNER' || actorRole === 'ADMIN'}
                  onResend={handleResendInvitation}
                  onRevoke={(invitation) => {
                    setRevokeError(null);
                    setRevokeTarget(invitation);
                  }}
                />
              </>
            )}
          </Card>
        )}
      </Tabs>

      {editingMember === null ? null : (
        <MemberEditDialog
          member={editingMember}
          members={members}
          actorRole={actorRole}
          currentUserId={currentUserId}
          isSubmitting={updateMutation.isPending}
          error={updateError}
          onSave={handleUpdate}
          onClose={() => {
            setEditingMember(null);
            setUpdateError(null);
          }}
        />
      )}

      <ConfirmDialog
        open={removeTarget !== null}
        title="Retirer ce membre ?"
        description={
          removeTarget === null
            ? ''
            : `${removeTarget.displayName} sera désactivé immédiatement, retiré de l’organisation et ses sessions seront révoquées.`
        }
        confirmLabel="Retirer le membre"
        tone="danger"
        loading={removeMutation.isPending}
        onConfirm={handleRemove}
        onClose={() => {
          if (!removeMutation.isPending) {
            setRemoveTarget(null);
            setRemoveError(null);
          }
        }}
      >
        {removeError === null ? null : (
          <p
            className="rounded-md border border-danger-border bg-danger-soft px-3 py-2 text-sm text-danger"
            role="alert"
          >
            {removeError}
          </p>
        )}
      </ConfirmDialog>

      {inviteOpen ? (
        <InvitationCreateDialog
          actorRole={actorRole}
          isSubmitting={createInvitationMutation.isPending}
          error={createError}
          onSubmit={handleCreateInvitation}
          onClose={() => {
            setInviteOpen(false);
            setCreateError(null);
          }}
        />
      ) : null}

      <ConfirmDialog
        open={revokeTarget !== null}
        title="Révoquer cette invitation ?"
        description={
          revokeTarget === null
            ? ''
            : `L’invitation envoyée à ${revokeTarget.email} ne pourra plus être acceptée.`
        }
        confirmLabel="Révoquer l’invitation"
        tone="danger"
        loading={revokeInvitationMutation.isPending}
        onConfirm={handleRevokeInvitation}
        onClose={() => {
          if (!revokeInvitationMutation.isPending) {
            setRevokeTarget(null);
            setRevokeError(null);
          }
        }}
      >
        {revokeError === null ? null : (
          <p
            className="rounded-md border border-danger-border bg-danger-soft px-3 py-2 text-sm text-danger"
            role="alert"
          >
            {revokeError}
          </p>
        )}
      </ConfirmDialog>
    </div>
  );
}

import { Settings } from 'lucide-react';
import { PageHeader } from '@/components/layout/page-header';
import { EmptyState, ErrorState, PanelSkeleton } from '@/components/feedback/states';
import {
  useCurrentOrganizationQuery,
  useUpdateOrganizationMutation,
} from '@/features/organizations/hooks/use-organizations';
import type {
  OrganizationUpdatePayload,
  OrganizationView,
} from '@/features/organizations/organizations.types';
import { formatDateTime } from '@/lib/format/dates';
import { notifyError, notifySuccess } from '@/stores/notification.store';
import { useSessionStore } from '@/stores/session.store';
import { OrganizationSettingsForm } from '../components/organization-settings-form';
import { getAdminErrorMessage } from '../utils/admin-errors';

function syncActiveOrganization(updated: OrganizationView): void {
  const state = useSessionStore.getState();

  if (state.user === null || state.activeOrganization === null) {
    return;
  }

  const activeOrganization =
    state.activeOrganization.id === updated.id
      ? {
          ...state.activeOrganization,
          name: updated.name,
          slug: updated.slug,
        }
      : state.activeOrganization;

  state.markAuthenticated({
    user: state.user,
    activeOrganization,
    organizations: state.organizations.map((organization) =>
      organization.id === updated.id
        ? { ...organization, name: updated.name, slug: updated.slug }
        : organization,
    ),
  });
}

export function AdminSettingsPage() {
  const organizationId = useSessionStore((state) => state.activeOrganization?.id ?? '');
  const actorRole = useSessionStore((state) => state.activeOrganization?.role ?? 'VIEWER');
  const organizationQuery = useCurrentOrganizationQuery(organizationId, organizationId.length > 0);
  const updateMutation = useUpdateOrganizationMutation(organizationId);
  const organization = organizationQuery.data;

  function handleSubmit(payload: OrganizationUpdatePayload): void {
    updateMutation.mutate(payload, {
      onSuccess: (updated) => {
        syncActiveOrganization(updated);
        notifySuccess('Les paramètres de l’organisation ont été enregistrés.');
      },
      onError: (error) => {
        notifyError(getAdminErrorMessage(error, 'Les paramètres n’ont pas pu être enregistrés.'));
      },
    });
  }

  if (organizationId.length === 0) {
    return (
      <div className="space-y-6">
        <PageHeader
          eyebrow="Administration"
          title="Paramètres de l’organisation"
          description="Consultez et modifiez les paramètres de l’organisation active."
        />
        <EmptyState
          title="Aucune organisation active"
          description="Sélectionnez une organisation pour accéder à ses paramètres."
          icon={<Settings aria-hidden="true" className="size-5" strokeWidth={1.5} />}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Administration"
        title="Paramètres de l’organisation"
        description="Le nom, le fuseau horaire et la rétention des exports sont modifiables par les administrateurs. Le slug reste réservé aux propriétaires. La devise EUR est imposée par le backend."
      />

      {organizationQuery.isPending ? (
        <div className="rounded-xl border border-border bg-card p-5 shadow-sm">
          <PanelSkeleton rows={5} label="Chargement des paramètres de l’organisation" />
        </div>
      ) : organizationQuery.isError || organization === undefined ? (
        <ErrorState
          title="Paramètres indisponibles"
          message={getAdminErrorMessage(
            organizationQuery.error,
            'Les paramètres de l’organisation n’ont pas pu être chargés.',
          )}
          onRetry={() => {
            void organizationQuery.refetch();
          }}
          retrying={organizationQuery.isFetching}
        />
      ) : (
        <>
          {actorRole === 'ADMIN' ? (
            <p className="rounded-md border border-border bg-muted px-3 py-2 text-sm leading-5 text-muted-foreground">
              Votre rôle d’administrateur vous permet de modifier le nom, le fuseau horaire et la
              rétention. Le slug et la devise sont réservés au propriétaire ou fixés par le backend.
            </p>
          ) : null}

          <OrganizationSettingsForm
            organization={organization}
            actorRole={actorRole}
            isSubmitting={updateMutation.isPending}
            submitError={
              updateMutation.isError
                ? getAdminErrorMessage(
                    updateMutation.error,
                    'Les paramètres n’ont pas pu être enregistrés.',
                  )
                : null
            }
            onSubmit={handleSubmit}
          />

          <p className="text-xs leading-5 text-muted-foreground">
            Dernière mise à jour : {formatDateTime(organization.updatedAt)} · Identifiant :{' '}
            <span className="font-mono">{organization.id}</span>
          </p>
        </>
      )}
    </div>
  );
}

import { useState } from 'react';
import { KeyRound, Plus } from 'lucide-react';
import { PageHeader } from '@/components/layout/page-header';
import { EmptyState, ErrorState, PanelSkeleton } from '@/components/feedback/states';
import { Button } from '@/components/ui/button';
import { Card, CardHeader } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/dialog';
import {
  useApiKeysQuery,
  useCreateApiKeyMutation,
  useRevokeApiKeyMutation,
  useRotateApiKeyMutation,
} from '@/features/organizations/hooks/use-organizations';
import type { ApiKeyCreatePayload, ApiKeyView } from '@/features/organizations/organizations.types';
import { notifySuccess } from '@/stores/notification.store';
import { useSessionStore } from '@/stores/session.store';
import { ApiKeyCreateDialog } from '../components/api-key-create-dialog';
import { ApiKeySecretDialog } from '../components/api-key-secret-dialog';
import { ApiKeysTable, type ApiKeyPendingAction } from '../components/api-keys-table';
import { getAdminErrorMessage } from '../utils/admin-errors';

interface CreatedSecret {
  keyName: string;
  secret: string;
  replacedKeyId?: string;
}

export function AdminApiKeysPage() {
  const organizationId = useSessionStore((state) => state.activeOrganization?.id ?? '');
  const apiKeysQuery = useApiKeysQuery(organizationId, organizationId.length > 0);
  const createMutation = useCreateApiKeyMutation(organizationId);
  const revokeMutation = useRevokeApiKeyMutation(organizationId);
  const rotateMutation = useRotateApiKeyMutation(organizationId);

  const [createOpen, setCreateOpen] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [pending, setPending] = useState<ApiKeyPendingAction>(null);
  const [revokeTarget, setRevokeTarget] = useState<ApiKeyView | null>(null);
  const [rotateTarget, setRotateTarget] = useState<ApiKeyView | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [createdSecret, setCreatedSecret] = useState<CreatedSecret | null>(null);

  const apiKeys = apiKeysQuery.data ?? [];

  function handleCreate(payload: ApiKeyCreatePayload): void {
    setCreateError(null);

    createMutation.mutate(payload, {
      onSuccess: (created) => {
        setCreateOpen(false);
        setCreatedSecret({ keyName: created.name, secret: created.secret });
        notifySuccess('La clé d’API a été créée. Copiez le secret avant de fermer la fenêtre.');
      },
      onError: (error) => {
        setCreateError(getAdminErrorMessage(error, 'La clé d’API n’a pas pu être créée.'));
      },
    });
  }

  function handleRevoke(): void {
    if (revokeTarget === null) {
      return;
    }

    setActionError(null);
    setPending({ keyId: revokeTarget.id, action: 'revoke' });
    revokeMutation.mutate(revokeTarget.id, {
      onSuccess: () => {
        notifySuccess(`La clé « ${revokeTarget.name} » a été révoquée.`);
        setRevokeTarget(null);
      },
      onError: (error) => {
        setActionError(getAdminErrorMessage(error, 'La clé d’API n’a pas pu être révoquée.'));
      },
      onSettled: () => {
        setPending(null);
      },
    });
  }

  function handleRotate(): void {
    if (rotateTarget === null) {
      return;
    }

    setActionError(null);
    setPending({ keyId: rotateTarget.id, action: 'rotate' });
    rotateMutation.mutate(rotateTarget.id, {
      onSuccess: (rotated) => {
        setRotateTarget(null);
        setCreatedSecret({
          keyName: rotated.name,
          secret: rotated.secret,
          replacedKeyId: rotated.replacedKeyId,
        });
        notifySuccess('La clé a été renouvelée. L’ancienne clé est immédiatement révoquée.');
      },
      onError: (error) => {
        setActionError(getAdminErrorMessage(error, 'La clé d’API n’a pas pu être renouvelée.'));
      },
      onSettled: () => {
        setPending(null);
      },
    });
  }

  if (organizationId.length === 0) {
    return (
      <div className="space-y-6">
        <PageHeader
          eyebrow="Administration"
          title="Clés d’API"
          description="Gérez les clés d’ingestion de l’organisation active."
        />
        <EmptyState
          title="Aucune organisation active"
          description="Sélectionnez une organisation pour gérer ses clés d’API."
          icon={<KeyRound aria-hidden="true" className="size-5" strokeWidth={1.5} />}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Administration"
        title="Clés d’API"
        description="Les clés permettent uniquement l’ingestion de données pour l’organisation active. Le secret n’est affiché qu’à la création ou au renouvellement, puis stocké sous forme hachée par le backend."
      />

      <Card>
        <CardHeader
          title="Clés d’ingestion"
          description="Révoquez toute clé compromise. Le renouvellement révoque l’ancienne clé et crée immédiatement une nouvelle valeur."
          action={
            <Button
              size="sm"
              icon={<Plus className="size-3.5" />}
              onClick={() => {
                setCreateError(null);
                setCreateOpen(true);
              }}
            >
              Créer une clé
            </Button>
          }
        />

        {apiKeysQuery.isPending ? (
          <div className="p-5">
            <PanelSkeleton label="Chargement des clés d’API" />
          </div>
        ) : apiKeysQuery.isError ? (
          <div className="p-5">
            <ErrorState
              title="Clés indisponibles"
              message={getAdminErrorMessage(
                apiKeysQuery.error,
                'La liste des clés d’API n’a pas pu être chargée.',
              )}
              onRetry={() => {
                void apiKeysQuery.refetch();
              }}
              retrying={apiKeysQuery.isFetching}
            />
          </div>
        ) : apiKeys.length === 0 ? (
          <div className="p-5">
            <EmptyState
              title="Aucune clé d’API"
              description="Créez une clé pour autoriser une intégration à envoyer des données d’ingestion."
              icon={<KeyRound aria-hidden="true" className="size-5" strokeWidth={1.5} />}
            />
          </div>
        ) : (
          <ApiKeysTable
            apiKeys={apiKeys}
            pending={pending}
            onRevoke={(apiKey) => {
              setActionError(null);
              setRevokeTarget(apiKey);
            }}
            onRotate={(apiKey) => {
              setActionError(null);
              setRotateTarget(apiKey);
            }}
          />
        )}
      </Card>

      <p className="text-xs leading-5 text-muted-foreground">
        Ne partagez jamais une clé d’API et ne la stockez pas dans le code source. Les secrets ne
        sont conservés ni dans le stockage local ni dans le stockage de session du navigateur.
      </p>

      {createOpen ? (
        <ApiKeyCreateDialog
          isSubmitting={createMutation.isPending}
          error={createError}
          onSubmit={handleCreate}
          onClose={() => {
            setCreateOpen(false);
            setCreateError(null);
          }}
        />
      ) : null}

      <ConfirmDialog
        open={revokeTarget !== null}
        title="Révoquer cette clé d’API ?"
        description={
          revokeTarget === null
            ? ''
            : `Toute intégration utilisant « ${revokeTarget.name} » perdra immédiatement l’accès à l’ingestion. Cette action est irréversible.`
        }
        confirmLabel="Révoquer la clé"
        tone="danger"
        loading={revokeMutation.isPending}
        onConfirm={handleRevoke}
        onClose={() => {
          if (!revokeMutation.isPending) {
            setRevokeTarget(null);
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
        open={rotateTarget !== null}
        title="Renouveler cette clé d’API ?"
        description={
          rotateTarget === null
            ? ''
            : `L’ancienne clé « ${rotateTarget.name} » sera révoquée immédiatement et remplacée par une nouvelle valeur. Mettez à jour vos intégrations avant de fermer la fenêtre du nouveau secret.`
        }
        confirmLabel="Renouveler la clé"
        loading={rotateMutation.isPending}
        onConfirm={handleRotate}
        onClose={() => {
          if (!rotateMutation.isPending) {
            setRotateTarget(null);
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

      {createdSecret === null ? null : (
        <ApiKeySecretDialog
          keyName={createdSecret.keyName}
          secret={createdSecret.secret}
          replacedKeyId={createdSecret.replacedKeyId}
          onClose={() => setCreatedSecret(null)}
        />
      )}
    </div>
  );
}

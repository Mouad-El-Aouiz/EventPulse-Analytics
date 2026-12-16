import { useState, type FormEvent } from 'react';
import { Dialog } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { FormField } from '@/components/forms/form-field';
import type { ApiKeyCreatePayload } from '@/features/organizations/organizations.types';
import { API_KEY_SCOPE, buildApiKeyCreatePayload } from '../utils/admin-validation';

interface ApiKeyCreateDialogProps {
  isSubmitting: boolean;
  error: string | null;
  onSubmit: (payload: ApiKeyCreatePayload) => void;
  onClose: () => void;
}

export function ApiKeyCreateDialog({
  isSubmitting,
  error,
  onSubmit,
  onClose,
}: ApiKeyCreateDialogProps) {
  const [name, setName] = useState('');
  const [expiresAtLocal, setExpiresAtLocal] = useState('');
  const [errors, setErrors] = useState<{ name?: string; expiresAt?: string }>({});

  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    const result = buildApiKeyCreatePayload({ name, expiresAtLocal });

    setErrors(result.errors);

    if (result.payload !== null) {
      onSubmit(result.payload);
    }
  }

  return (
    <Dialog
      open
      title="Créer une clé d’API"
      description="Cette ressource administrative appartient à l’organisation active. Elle ne fournit aucune authentification machine externe. Le secret ne sera affiché qu’une seule fois."
      onClose={() => {
        if (!isSubmitting) {
          onClose();
        }
      }}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={isSubmitting}>
            Annuler
          </Button>
          <Button type="submit" form="api-key-create-form" loading={isSubmitting}>
            Créer la clé
          </Button>
        </>
      }
    >
      <form id="api-key-create-form" className="space-y-4" onSubmit={handleSubmit} noValidate>
        <FormField
          label="Nom de la clé"
          htmlFor="api-key-name"
          error={errors.name}
          hint="Un libellé explicite facilite la rotation et la révocation."
          required
        >
          <Input
            id="api-key-name"
            value={name}
            maxLength={100}
            disabled={isSubmitting}
            aria-invalid={errors.name === undefined ? undefined : true}
            aria-describedby={
              errors.name === undefined ? 'api-key-name-hint' : 'api-key-name-error'
            }
            onChange={(event) => setName(event.target.value)}
          />
        </FormField>

        <FormField
          label="Expiration (optionnelle)"
          htmlFor="api-key-expires-at"
          error={errors.expiresAt}
          hint="Laissez vide pour une clé sans expiration. Une date passée est refusée."
        >
          <Input
            id="api-key-expires-at"
            type="datetime-local"
            value={expiresAtLocal}
            disabled={isSubmitting}
            aria-invalid={errors.expiresAt === undefined ? undefined : true}
            aria-describedby={
              errors.expiresAt === undefined
                ? 'api-key-expires-at-hint'
                : 'api-key-expires-at-error'
            }
            onChange={(event) => setExpiresAtLocal(event.target.value)}
          />
        </FormField>

        <div className="rounded-md border border-border bg-muted px-3 py-2">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            Scope accordé
          </p>
          <code className="mt-1 inline-block rounded border border-border bg-card px-1.5 py-0.5 text-xs text-foreground">
            {API_KEY_SCOPE}
          </code>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">
            Le scope historique <code>ingestion:write</code> est conservé pour compatibilité
            administrative. Il n’autorise aucune route machine externe en V1.
          </p>
        </div>

        {error === null ? null : (
          <p
            className="rounded-md border border-danger-border bg-danger-soft px-3 py-2 text-sm text-danger"
            role="alert"
          >
            {error}
          </p>
        )}
      </form>
    </Dialog>
  );
}

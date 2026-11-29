import { useEffect, useState, type FormEvent } from 'react';
import { RotateCcw, Save } from 'lucide-react';
import { FormField } from '@/components/forms/form-field';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { Role } from '@/types/domain';
import type {
  OrganizationUpdatePayload,
  OrganizationView,
} from '@/features/organizations/organizations.types';
import {
  buildOrganizationUpdate,
  organizationSettingsFromView,
  type OrganizationSettingsDraft,
  type OrganizationSettingsErrors,
} from '../utils/admin-validation';

const TIMEZONE_SUGGESTIONS = [
  'Europe/Paris',
  'Europe/London',
  'Europe/Berlin',
  'Africa/Casablanca',
  'America/New_York',
  'UTC',
];

interface OrganizationSettingsFormProps {
  organization: OrganizationView;
  actorRole: Role;
  isSubmitting: boolean;
  submitError: string | null;
  onSubmit: (payload: OrganizationUpdatePayload) => void;
}

export function OrganizationSettingsForm({
  organization,
  actorRole,
  isSubmitting,
  submitError,
  onSubmit,
}: OrganizationSettingsFormProps) {
  const isOwner = actorRole === 'OWNER';
  const [draft, setDraft] = useState<OrganizationSettingsDraft>(() =>
    organizationSettingsFromView(organization),
  );
  const [errors, setErrors] = useState<OrganizationSettingsErrors>({});
  const [formMessage, setFormMessage] = useState<string | null>(null);

  useEffect(() => {
    setDraft(organizationSettingsFromView(organization));
    setErrors({});
    setFormMessage(null);
  }, [organization]);

  const changed =
    draft.name.trim() !== organization.name ||
    (isOwner && draft.slug.trim() !== organization.slug) ||
    draft.timezone.trim() !== organization.timezone ||
    draft.exportRetentionDays.trim() !== String(organization.exportRetentionDays);

  function updateField<K extends keyof OrganizationSettingsDraft>(
    field: K,
    value: OrganizationSettingsDraft[K],
  ): void {
    setDraft((current) => ({ ...current, [field]: value }));
    setFormMessage(null);
  }

  function handleReset(): void {
    setDraft(organizationSettingsFromView(organization));
    setErrors({});
    setFormMessage(null);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    const result = buildOrganizationUpdate(organization, draft, actorRole);

    setErrors(result.errors);

    if (result.payload === null) {
      setFormMessage(
        Object.keys(result.errors).length > 0
          ? 'Corrigez les champs signalés avant d’enregistrer.'
          : 'Aucune modification à enregistrer.',
      );
      return;
    }

    setFormMessage(null);
    onSubmit(result.payload);
  }

  return (
    <form className="space-y-6" onSubmit={handleSubmit} noValidate>
      <section
        aria-labelledby="organization-identity-title"
        className="rounded-xl border border-border bg-card p-5 shadow-sm"
      >
        <h2 id="organization-identity-title" className="text-sm font-semibold text-foreground">
          Identité de l’organisation
        </h2>
        <p className="mt-1 text-xs leading-5 text-muted-foreground">
          Le nom est visible par tous les membres. Le slug identifie l’organisation dans les URL et
          reste réservé aux propriétaires.
        </p>

        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <FormField label="Nom" htmlFor="organization-name" error={errors.name} required>
            <Input
              id="organization-name"
              value={draft.name}
              maxLength={150}
              disabled={isSubmitting}
              aria-invalid={errors.name === undefined ? undefined : true}
              aria-describedby={errors.name === undefined ? undefined : 'organization-name-error'}
              onChange={(event) => updateField('name', event.target.value)}
            />
          </FormField>

          {isOwner ? (
            <FormField
              label="Slug"
              htmlFor="organization-slug"
              error={errors.slug}
              hint="Minuscules, chiffres et tirets simples. 2 à 80 caractères."
              required
            >
              <Input
                id="organization-slug"
                value={draft.slug}
                maxLength={80}
                disabled={isSubmitting}
                aria-invalid={errors.slug === undefined ? undefined : true}
                aria-describedby={
                  errors.slug === undefined ? 'organization-slug-hint' : 'organization-slug-error'
                }
                onChange={(event) => updateField('slug', event.target.value)}
              />
            </FormField>
          ) : (
            <FormField
              label="Slug"
              htmlFor="organization-slug-readonly"
              hint="Seul un propriétaire peut modifier le slug."
            >
              <Input id="organization-slug-readonly" value={organization.slug} readOnly disabled />
            </FormField>
          )}
        </div>
      </section>

      <section
        aria-labelledby="organization-regional-title"
        className="rounded-xl border border-border bg-card p-5 shadow-sm"
      >
        <h2 id="organization-regional-title" className="text-sm font-semibold text-foreground">
          Paramètres régionaux et rétention
        </h2>

        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <FormField
            label="Fuseau horaire"
            htmlFor="organization-timezone"
            error={errors.timezone}
            hint="Fuseau IANA utilisé pour l’affichage des dates de l’organisation."
            required
          >
            <Input
              id="organization-timezone"
              list="organization-timezone-options"
              value={draft.timezone}
              maxLength={64}
              disabled={isSubmitting}
              aria-invalid={errors.timezone === undefined ? undefined : true}
              aria-describedby={
                errors.timezone === undefined
                  ? 'organization-timezone-hint'
                  : 'organization-timezone-error'
              }
              onChange={(event) => updateField('timezone', event.target.value)}
            />
            <datalist id="organization-timezone-options">
              {TIMEZONE_SUGGESTIONS.map((timezone) => (
                <option key={timezone} value={timezone} />
              ))}
            </datalist>
          </FormField>

          <FormField
            label="Devise"
            htmlFor="organization-currency"
            hint="Devise unique prise en charge par le backend."
          >
            <Input id="organization-currency" value={organization.currency} readOnly disabled />
          </FormField>

          <FormField
            label="Rétention des exports (jours)"
            htmlFor="organization-retention"
            error={errors.exportRetentionDays}
            hint="Entre 1 et 365 jours. Les exports expirés ne sont plus téléchargeables."
            required
          >
            <Input
              id="organization-retention"
              type="number"
              inputMode="numeric"
              min={1}
              max={365}
              step={1}
              value={draft.exportRetentionDays}
              disabled={isSubmitting}
              aria-invalid={errors.exportRetentionDays === undefined ? undefined : true}
              aria-describedby={
                errors.exportRetentionDays === undefined
                  ? 'organization-retention-hint'
                  : 'organization-retention-error'
              }
              onChange={(event) => updateField('exportRetentionDays', event.target.value)}
            />
          </FormField>
        </div>
      </section>

      {submitError === null ? null : (
        <p
          className="rounded-md border border-danger-border bg-danger-soft px-3 py-2 text-sm text-danger"
          role="alert"
        >
          {submitError}
        </p>
      )}

      {formMessage === null ? null : (
        <p className="text-sm text-muted-foreground" role="status">
          {formMessage}
        </p>
      )}

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button
          type="button"
          variant="secondary"
          disabled={!changed || isSubmitting}
          icon={<RotateCcw className="size-4" />}
          onClick={handleReset}
        >
          Rétablir
        </Button>
        <Button
          type="submit"
          disabled={!changed}
          loading={isSubmitting}
          icon={<Save className="size-4" />}
        >
          Enregistrer les modifications
        </Button>
      </div>

      <p className="text-xs leading-5 text-muted-foreground">
        Seuls les champs modifiés sont transmis. Les règles de validation et les permissions sont
        revérifiées côté serveur.
      </p>
    </form>
  );
}

import { useMemo, useState, type FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Save } from 'lucide-react';
import { PageHeader } from '@/components/layout/page-header';
import { ErrorState, PanelSkeleton } from '@/components/feedback/states';
import { FormErrorSummary, FormField } from '@/components/forms/form-field';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { LinkButton } from '@/components/ui/link-button';
import { Select } from '@/components/ui/select';
import { getApiErrorMessage, getFieldErrors } from '@/lib/api/messages';
import { GENDER_LABELS } from '@/lib/labels';
import { notifySuccess } from '@/stores/notification.store';
import { useSessionStore } from '@/stores/session.store';
import type { Gender } from '@/types/domain';
import type { ParticipantView } from '../participants.types';
import {
  useCreateParticipantMutation,
  useParticipantQuery,
  useUpdateParticipantMutation,
} from '../hooks/use-participants';
import {
  buildParticipantPayload,
  emptyParticipantForm,
  participantFieldErrors,
  participantToForm,
  validateParticipantForm,
  type ParticipantFormErrors,
  type ParticipantFormValues,
} from '../utils/participants-validation';

export function ParticipantFormPage() {
  const { participantId } = useParams<{ participantId: string }>();
  const organizationId = useSessionStore((state) => state.activeOrganization?.id ?? '');
  const isEdit = participantId !== undefined;
  const participantQuery = useParticipantQuery(organizationId, participantId ?? '');

  if (!isEdit) {
    return (
      <ParticipantForm
        key="new"
        organizationId={organizationId}
        title="Nouveau participant"
        description="Créez une fiche participant. L’unicité de l’e-mail est contrôlée par le backend."
      />
    );
  }

  if (participantQuery.isPending) {
    return (
      <div className="space-y-6">
        <PageHeader
          eyebrow="Organisation / Participants"
          title="Modifier le participant"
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
          title="Modifier le participant"
          backTo={{ to: '/participants', label: 'Retour aux participants' }}
        />
        <ErrorState
          message={getApiErrorMessage(
            participantQuery.error,
            'Le participant n’a pas pu être chargé.',
          )}
          onRetry={() => {
            void participantQuery.refetch();
          }}
          retrying={participantQuery.isFetching}
        />
      </div>
    );
  }

  return (
    <ParticipantForm
      key={participantQuery.data.id}
      organizationId={organizationId}
      participant={participantQuery.data}
      title="Modifier le participant"
      description="Mettez à jour les coordonnées et le profil du participant."
    />
  );
}

function ParticipantForm({
  organizationId,
  participant,
  title,
  description,
}: {
  organizationId: string;
  participant?: ParticipantView;
  title: string;
  description: string;
}) {
  const navigate = useNavigate();
  const [values, setValues] = useState<ParticipantFormValues>(() =>
    participant === undefined ? emptyParticipantForm() : participantToForm(participant),
  );
  const [errors, setErrors] = useState<ParticipantFormErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);

  const createMutation = useCreateParticipantMutation(organizationId);
  const updateMutation = useUpdateParticipantMutation(organizationId, participant?.id ?? '');
  const mutation = participant === undefined ? createMutation : updateMutation;
  const readOnly =
    participant !== undefined &&
    (participant.anonymizedAt !== null ||
      participant.erasedAt !== null ||
      participant.mergedIntoParticipantId !== null);

  const validationMessages = useMemo(
    () => Object.values(errors).filter((message): message is string => message !== undefined),
    [errors],
  );

  function update<K extends keyof ParticipantFormValues>(
    field: K,
    value: ParticipantFormValues[K],
  ): void {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
  }

  async function handleSubmit(formEvent: FormEvent<HTMLFormElement>): Promise<void> {
    formEvent.preventDefault();
    setSubmitError(null);

    const nextErrors = validateParticipantForm(values);

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    try {
      if (participant === undefined) {
        const created = await createMutation.mutateAsync(buildParticipantPayload(values));
        notifySuccess('Le participant a été créé.');
        navigate(`/participants/${created.id}`);
        return;
      }

      const updated = await updateMutation.mutateAsync(buildParticipantPayload(values));
      notifySuccess('Le participant a été mis à jour.');
      navigate(`/participants/${updated.id}`);
    } catch (error) {
      setErrors(participantFieldErrors(getFieldErrors(error)));
      setSubmitError(getApiErrorMessage(error, 'Le participant n’a pas pu être enregistré.'));
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Organisation / Participants"
        title={title}
        description={description}
        backTo={{
          to: participant === undefined ? '/participants' : `/participants/${participant.id}`,
          label: participant === undefined ? 'Retour aux participants' : 'Retour au participant',
        }}
      />

      {participant !== undefined && participant.anonymizedAt !== null ? (
        <div
          className="flex flex-wrap items-center gap-2 rounded-lg border border-warning-border bg-warning-soft px-4 py-3 text-sm text-warning"
          role="status"
        >
          <Badge tone="warning">Anonymisé</Badge>
          <span>
            Les données personnelles ont été anonymisées et ne doivent plus être modifiées.
          </span>
        </div>
      ) : null}

      {participant !== undefined && participant.mergedIntoParticipantId !== null ? (
        <div
          className="flex flex-wrap items-center gap-2 rounded-lg border border-border bg-muted px-4 py-3 text-sm text-foreground"
          role="status"
        >
          <Badge tone="muted">Fusionné</Badge>
          <span>Cette fiche a été fusionnée dans un autre participant et n’est plus active.</span>
        </div>
      ) : null}

      {submitError === null ? null : (
        <ErrorState title="Enregistrement impossible" message={submitError} compact />
      )}
      <FormErrorSummary errors={validationMessages} />

      <form onSubmit={(formEvent) => void handleSubmit(formEvent)} noValidate className="space-y-6">
        <Card>
          <div className="border-b border-border px-5 py-4">
            <h2 className="text-sm font-semibold text-foreground">Identité</h2>
          </div>
          <div className="grid grid-cols-1 gap-4 px-5 py-5 md:grid-cols-2">
            <FormField
              label="Prénom"
              htmlFor="participant-first-name"
              required
              error={errors.firstName}
            >
              <Input
                id="participant-first-name"
                value={values.firstName}
                maxLength={100}
                disabled={readOnly}
                onChange={(inputEvent) => update('firstName', inputEvent.target.value)}
                aria-invalid={errors.firstName !== undefined}
              />
            </FormField>
            <FormField label="Nom" htmlFor="participant-last-name" required error={errors.lastName}>
              <Input
                id="participant-last-name"
                value={values.lastName}
                maxLength={100}
                disabled={readOnly}
                onChange={(inputEvent) => update('lastName', inputEvent.target.value)}
                aria-invalid={errors.lastName !== undefined}
              />
            </FormField>
            <FormField
              label="E-mail"
              htmlFor="participant-email"
              required
              error={errors.email}
              className="md:col-span-2"
            >
              <Input
                id="participant-email"
                type="email"
                autoComplete="email"
                value={values.email}
                maxLength={320}
                disabled={readOnly}
                onChange={(inputEvent) => update('email', inputEvent.target.value)}
                aria-invalid={errors.email !== undefined}
              />
            </FormField>
            <FormField label="Téléphone" htmlFor="participant-phone" error={errors.phone}>
              <Input
                id="participant-phone"
                type="tel"
                autoComplete="tel"
                value={values.phone}
                maxLength={30}
                disabled={readOnly}
                onChange={(inputEvent) => update('phone', inputEvent.target.value)}
                aria-invalid={errors.phone !== undefined}
              />
            </FormField>
            <FormField
              label="Année de naissance"
              htmlFor="participant-birth-year"
              error={errors.birthYear}
            >
              <Input
                id="participant-birth-year"
                type="number"
                inputMode="numeric"
                min={1900}
                max={2100}
                value={values.birthYear}
                disabled={readOnly}
                onChange={(inputEvent) => update('birthYear', inputEvent.target.value)}
                aria-invalid={errors.birthYear !== undefined}
              />
            </FormField>
            <FormField label="Genre" htmlFor="participant-gender" error={errors.gender}>
              <Select
                id="participant-gender"
                value={values.gender}
                disabled={readOnly}
                onChange={(selectEvent) =>
                  update('gender', selectEvent.target.value as Gender | '')
                }
              >
                <option value="">Non renseigné</option>
                {Object.entries(GENDER_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </Select>
            </FormField>
          </div>
        </Card>

        <Card>
          <div className="border-b border-border px-5 py-4">
            <h2 className="text-sm font-semibold text-foreground">Localisation</h2>
          </div>
          <div className="grid grid-cols-1 gap-4 px-5 py-5 md:grid-cols-3">
            <FormField
              label="Pays (ISO 2)"
              htmlFor="participant-country"
              error={errors.country}
              hint="Par exemple FR, BE ou CA."
            >
              <Input
                id="participant-country"
                maxLength={2}
                value={values.country}
                disabled={readOnly}
                onChange={(inputEvent) => update('country', inputEvent.target.value.toUpperCase())}
                aria-invalid={errors.country !== undefined}
              />
            </FormField>
            <FormField label="Région" htmlFor="participant-region" error={errors.region}>
              <Input
                id="participant-region"
                maxLength={100}
                value={values.region}
                disabled={readOnly}
                onChange={(inputEvent) => update('region', inputEvent.target.value)}
                aria-invalid={errors.region !== undefined}
              />
            </FormField>
            <FormField label="Ville" htmlFor="participant-city" error={errors.city}>
              <Input
                id="participant-city"
                maxLength={100}
                value={values.city}
                disabled={readOnly}
                onChange={(inputEvent) => update('city', inputEvent.target.value)}
                aria-invalid={errors.city !== undefined}
              />
            </FormField>
          </div>
        </Card>

        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <LinkButton
            to={participant === undefined ? '/participants' : `/participants/${participant.id}`}
            variant="secondary"
          >
            Annuler
          </LinkButton>
          <Button
            type="submit"
            loading={mutation.isPending}
            disabled={readOnly}
            icon={<Save className="size-4" />}
          >
            {participant === undefined ? 'Créer le participant' : 'Enregistrer'}
          </Button>
        </div>
      </form>
    </div>
  );
}

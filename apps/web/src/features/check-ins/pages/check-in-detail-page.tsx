import type { ReactNode } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, Lock } from 'lucide-react';
import { PageHeader } from '@/components/layout/page-header';
import { ErrorState, PanelSkeleton } from '@/components/feedback/states';
import { CheckInStatusBadge, RegistrationStatusBadge } from '@/components/domain/status-badges';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { getApiErrorMessage } from '@/lib/api/messages';
import { formatDateTime } from '@/lib/format/dates';
import {
  CHECK_IN_REASON_LABELS,
  CHECK_IN_SOURCE_LABELS,
  REGISTRATION_STATUS_LABELS,
} from '@/lib/labels';
import { useSessionStore } from '@/stores/session.store';
import { useEventQuery } from '@/features/events/hooks/use-events';
import { useCheckInQuery } from '../hooks/use-check-ins';
import { CHECK_IN_REASON_EXPLANATIONS } from '../check-ins.types';
import { getCheckInWindow } from '../utils/check-in-window';

export function CheckInDetailPage() {
  const { checkInId = '' } = useParams<{ checkInId: string }>();
  const organizationId = useSessionStore((state) => state.activeOrganization?.id ?? '');
  const checkInQuery = useCheckInQuery(organizationId, checkInId);
  const eventQuery = useEventQuery(organizationId, checkInQuery.data?.eventId ?? '');

  if (checkInQuery.isPending) {
    return (
      <div className="space-y-6">
        <PageHeader
          eyebrow="Organisation / Opérations"
          title="Check-in"
          backTo={{ to: '/check-ins', label: 'Retour aux check-ins' }}
        />
        <div className="rounded-xl border border-border bg-card p-5">
          <PanelSkeleton label="Chargement du check-in" />
        </div>
      </div>
    );
  }

  if (checkInQuery.isError || checkInQuery.data === undefined) {
    return (
      <div className="space-y-6">
        <PageHeader
          eyebrow="Organisation / Opérations"
          title="Check-in"
          backTo={{ to: '/check-ins', label: 'Retour aux check-ins' }}
        />
        <ErrorState
          message={getApiErrorMessage(
            checkInQuery.error,
            'Le check-in n’a pas pu être chargé ou n’est pas accessible avec votre rôle.',
          )}
          onRetry={() => {
            void checkInQuery.refetch();
          }}
          retrying={checkInQuery.isFetching}
        />
      </div>
    );
  }

  const checkIn = checkInQuery.data;
  const timeZone = eventQuery.data?.timezone;
  const window = eventQuery.data === undefined ? null : getCheckInWindow(eventQuery.data);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Organisation / Opérations"
        title={
          checkIn.participant === null
            ? 'Check-in'
            : `${checkIn.participant.firstName} ${checkIn.participant.lastName}`
        }
        description={checkIn.event?.name ?? 'Événement introuvable'}
        backTo={{ to: '/check-ins', label: 'Retour aux check-ins' }}
      />

      <div className="flex flex-wrap items-center gap-2">
        <CheckInStatusBadge status={checkIn.status} />
        <Badge tone="muted">{CHECK_IN_SOURCE_LABELS[checkIn.source]}</Badge>
        <span className="text-xs text-muted-foreground">
          Check-in le {formatDateTime(checkIn.checkedInAt, timeZone)}
        </span>
      </div>

      {checkIn.status === 'VALID' ? (
        <div className="flex items-start gap-3 rounded-lg border border-success-border bg-success-soft px-4 py-3 text-sm text-success">
          <CheckCircle2 aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          <div>
            <p className="font-medium">Check-in valide</p>
            <p className="mt-1 text-xs leading-5">
              Le participant remplissait les conditions au moment de l’enregistrement. Un seul
              check-in valide est autorisé par participant et par événement.
            </p>
          </div>
        </div>
      ) : (
        <div className="flex items-start gap-3 rounded-lg border border-danger-border bg-danger-soft px-4 py-3 text-sm text-danger">
          <AlertTriangle aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          <div>
            <p className="font-medium">
              Check-in refusé
              {checkIn.reason === null ? '' : ` — ${CHECK_IN_REASON_LABELS[checkIn.reason]}`}
            </p>
            <p className="mt-1 text-xs leading-5">
              {checkIn.reason === null
                ? 'Les règles d’éligibilité n’étaient pas satisfaites.'
                : CHECK_IN_REASON_EXPLANATIONS[checkIn.reason]}
            </p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <div className="border-b border-border px-5 py-4">
            <h2 className="text-sm font-semibold text-foreground">Détail du check-in</h2>
          </div>
          <dl className="grid grid-cols-1 gap-x-6 gap-y-5 px-5 py-5 sm:grid-cols-2">
            <InfoRow label="Participant">
              {checkIn.participant === null ? (
                <span className="text-muted-foreground">Introuvable</span>
              ) : (
                <Link
                  to={`/participants/${checkIn.participant.id}`}
                  className="font-medium text-brand-700 underline-offset-4 hover:underline"
                >
                  {checkIn.participant.firstName} {checkIn.participant.lastName}
                </Link>
              )}
            </InfoRow>
            <InfoRow label="Événement">
              {checkIn.event === null ? (
                <span className="text-muted-foreground">Introuvable</span>
              ) : (
                <Link
                  to={`/events/${checkIn.event.id}`}
                  className="font-medium text-brand-700 underline-offset-4 hover:underline"
                >
                  {checkIn.event.name}
                </Link>
              )}
            </InfoRow>
            <InfoRow label="Inscription">
              {checkIn.registration === null ? (
                <span className="text-muted-foreground">Aucune inscription liée</span>
              ) : (
                <>
                  <Link
                    to={`/registrations/${checkIn.registration.id}`}
                    className="font-medium text-brand-700 underline-offset-4 hover:underline"
                  >
                    Consulter l’inscription
                  </Link>
                  <div className="mt-1">
                    <RegistrationStatusBadge status={checkIn.registration.status} />
                  </div>
                </>
              )}
            </InfoRow>
            <InfoRow label="Statut de l’inscription">
              {checkIn.registration === null
                ? '—'
                : REGISTRATION_STATUS_LABELS[checkIn.registration.status]}
            </InfoRow>
            <InfoRow label="Source">{CHECK_IN_SOURCE_LABELS[checkIn.source]}</InfoRow>
            <InfoRow label="Motif">
              {checkIn.reason === null ? '—' : CHECK_IN_REASON_LABELS[checkIn.reason]}
            </InfoRow>
            <InfoRow label="Heure du check-in">
              {formatDateTime(checkIn.checkedInAt, timeZone)}
              {timeZone === undefined ? null : (
                <div className="text-xs text-muted-foreground">Fuseau : {timeZone}</div>
              )}
            </InfoRow>
            <InfoRow label="Enregistré le">{formatDateTime(checkIn.createdAt, timeZone)}</InfoRow>
            <InfoRow label="Identifiant" className="sm:col-span-2">
              <span className="font-mono text-xs">{checkIn.id}</span>
            </InfoRow>
          </dl>
        </Card>

        <div className="space-y-6">
          {window === null ? null : (
            <Card>
              <div className="border-b border-border px-5 py-4">
                <h2 className="text-sm font-semibold text-foreground">
                  Fenêtre de check-in de l’événement
                </h2>
              </div>
              <dl className="space-y-3 px-5 py-5 text-sm">
                <div>
                  <dt className="text-xs text-muted-foreground">Ouverture</dt>
                  <dd>
                    {window.opensAt === null ? '—' : formatDateTime(window.opensAt, timeZone)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">Fermeture</dt>
                  <dd>
                    {window.closesAt === null ? '—' : formatDateTime(window.closesAt, timeZone)}
                  </dd>
                </div>
                <p className="text-xs leading-5 text-muted-foreground">
                  Projection informative de la configuration de l’événement ; le backend reste seul
                  juge de l’éligibilité.
                </p>
              </dl>
            </Card>
          )}

          <Card>
            <div className="flex items-start gap-3 px-5 py-5">
              <Lock aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
              <div className="text-xs leading-5 text-muted-foreground">
                <p className="font-medium text-foreground">Check-in immuable</p>
                <p className="mt-1">
                  Aucun endpoint de modification ou de suppression n’est exposé. Pour corriger une
                  situation, vérifiez l’inscription, l’événement ou la fenêtre horaire avant une
                  nouvelle tentative.
                </p>
              </div>
            </div>
          </Card>
        </div>
      </div>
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

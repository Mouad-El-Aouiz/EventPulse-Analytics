
import { useState } from 'react';
import { Search, UserRound } from 'lucide-react';
import { FormField } from '@/components/forms/form-field';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useDebouncedValue } from '@/hooks/use-debounced-value';
import { getApiErrorMessage } from '@/lib/api/messages';
import {
  useParticipantRegistrationCandidatesQuery,
  useParticipantSearchQuery,
} from '@/features/participants/hooks/use-participants';
import type { ParticipantView } from '@/features/participants/participants.types';

export interface ParticipantSelection {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
}

export function ParticipantPicker({
  organizationId,
  eventId,
  value,
  onChange,
  disabled = false,
  error,
  searchMode = 'registration-candidates',
}: {
  organizationId: string;
  eventId: string;
  value: ParticipantSelection | null;
  onChange: (value: ParticipantSelection | null) => void;
  disabled?: boolean;
  error?: string;
  searchMode?: 'registration-candidates' | 'event-participants';
}) {
  const [term, setTerm] = useState('');
  const debouncedTerm = useDebouncedValue(term.trim(), 300);
  const searchEnabled =
    eventId.length > 0 && debouncedTerm.length >= 2 && value === null && !disabled;

  const candidateSearchQuery = useParticipantRegistrationCandidatesQuery(
    organizationId,
    { eventId, q: debouncedTerm, limit: 8, sort: 'lastName' },
    searchEnabled && searchMode === 'registration-candidates',
  );

  const eventParticipantsSearchQuery = useParticipantSearchQuery(
    organizationId,
    { eventId, q: debouncedTerm, limit: 8, sort: 'lastName' },
    searchEnabled && searchMode === 'event-participants',
  );

  const searchQuery =
    searchMode === 'event-participants' ? eventParticipantsSearchQuery : candidateSearchQuery;

  const results = searchQuery.data ?? [];

  function select(participant: ParticipantView): void {
    onChange({
      id: participant.id,
      firstName: participant.firstName,
      lastName: participant.lastName,
      email: participant.email,
    });
    setTerm('');
  }

  return (
    <FormField
      label="Participant"
      htmlFor="registration-participant-search"
      required
      error={error}
      hint={
        value === null
          ? 'Recherchez un participant existant par nom, prénom ou e-mail (2 caractères minimum).'
          : undefined
      }
    >
      {value === null ? (
        <div className="space-y-2">
          <div className="relative">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            />
            <Input
              id="registration-participant-search"
              type="search"
              placeholder="Nom, prénom ou e-mail"
              value={term}
              disabled={disabled || eventId.length === 0}
              className="pl-9"
              aria-invalid={error !== undefined}
              onChange={(event) => setTerm(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.preventDefault();
                }
              }}
            />
          </div>

          {eventId.length === 0 ? (
            <p className="text-xs text-warning">Sélectionnez d'abord un événement.</p>
          ) : null}

          {eventId.length === 0 ? (
            <p className="text-xs text-warning">Sélectionnez d'abord un événement.</p>
          ) : null}

          {debouncedTerm.length > 0 && debouncedTerm.length < 2 ? (
            <p className="text-xs text-warning">Saisissez au moins 2 caractères.</p>
          ) : null}

          {searchEnabled && searchQuery.isPending ? (
            <p className="text-xs text-muted-foreground" role="status">
              Recherche en cours…
            </p>
          ) : null}

          {searchEnabled && searchQuery.isError ? (
            <p className="text-xs text-danger" role="alert">
              {getApiErrorMessage(searchQuery.error, 'La recherche de participants a échoué.')}
            </p>
          ) : null}

          {searchEnabled && searchQuery.isSuccess && results.length === 0 ? (
            <p className="text-xs text-muted-foreground" role="status">
              Aucun participant ne correspond à cette recherche.
            </p>
          ) : null}

          {results.length > 0 ? (
            <ul className="divide-y divide-border overflow-hidden rounded-md border border-border">
              {results.map((participant) => {
                const inactive =
                  participant.anonymizedAt !== null ||
                  participant.erasedAt !== null ||
                  participant.mergedIntoParticipantId !== null;

                return (
                  <li key={participant.id}>
                    <button
                      type="button"
                      className="flex w-full items-center justify-between gap-3 px-3 py-2 text-left hover:bg-muted focus-visible:bg-muted focus-visible:outline-none"
                      onClick={() => select(participant)}
                    >
                      <span className="flex min-w-0 items-center gap-2">
                        <UserRound
                          aria-hidden="true"
                          className="size-4 shrink-0 text-muted-foreground"
                        />
                        <span className="min-w-0">
                          <span className="block truncate text-sm font-medium text-foreground">
                            {participant.firstName} {participant.lastName}
                          </span>
                          <span className="block truncate text-xs text-muted-foreground">
                            {participant.email}
                          </span>
                        </span>
                      </span>
                      {inactive ? (
                        <Badge tone={participant.erasedAt !== null ? 'danger' : 'warning'}>
                          {participant.anonymizedAt !== null ? 'Anonymisé' : 'Inactif'}
                        </Badge>
                      ) : null}
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : null}
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border bg-muted px-3 py-2">
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-foreground">
              {value.firstName} {value.lastName}
            </p>
            <p className="truncate text-xs text-muted-foreground">{value.email}</p>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={disabled}
            onClick={() => onChange(null)}
          >
            Changer
          </Button>
        </div>
      )}
    </FormField>
  );
}

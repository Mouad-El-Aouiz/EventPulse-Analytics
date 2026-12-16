import { useState } from 'react';
import { Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { LoadingLine } from '@/components/feedback/states';
import { getApiErrorMessage } from '@/lib/api/messages';
import { useDebouncedValue } from '@/hooks/use-debounced-value';
import { notifySuccess } from '@/stores/notification.store';
import type { ParticipantView } from '../participants.types';
import { useMergeParticipantsMutation, useParticipantSearchQuery } from '../hooks/use-participants';

export function ParticipantMergeDialog({
  organizationId,
  participant,
  onClose,
  onMerged,
}: {
  organizationId: string;
  participant: ParticipantView;
  onClose: () => void;
  onMerged: (targetParticipantId: string) => void;
}) {
  const [search, setSearch] = useState('');
  const [targetId, setTargetId] = useState('');
  const [error, setError] = useState<string | null>(null);
  const debouncedSearch = useDebouncedValue(search.trim(), 300);
  const searchEnabled = debouncedSearch.length >= 2;
  const searchQuery = useParticipantSearchQuery(
    organizationId,
    { limit: 10, q: debouncedSearch, sort: 'lastName' },
    searchEnabled,
  );
  const mergeMutation = useMergeParticipantsMutation(organizationId);

  const candidates =
    searchQuery.data?.filter(
      (candidate) =>
        candidate.id !== participant.id &&
        candidate.anonymizedAt === null &&
        candidate.mergedIntoParticipantId === null &&
        candidate.erasedAt === null,
    ) ?? [];

  function close(): void {
    if (!mergeMutation.isPending) {
      onClose();
    }
  }

  async function handleMerge(): Promise<void> {
    if (targetId.length === 0) {
      setError('Sélectionnez le participant cible de la fusion.');
      return;
    }

    setError(null);

    try {
      const target = await mergeMutation.mutateAsync({
        sourceParticipantId: participant.id,
        targetParticipantId: targetId,
      });
      notifySuccess('Les participants ont été fusionnés.');
      onMerged(target.id);
    } catch (mergeError) {
      setError(
        getApiErrorMessage(mergeError, 'La fusion n’a pas pu être réalisée.', {
          PARTICIPANT_MERGE_BLOCKED:
            'La fusion est refusée : le participant source possède au moins un check-in.',
          PARTICIPANT_MERGE_FINANCIAL_HISTORY:
            'La fusion est refusée : le participant source possède un historique financier.',
          PARTICIPANT_MERGE_REGISTRATION_CONFLICT:
            'La fusion est refusée : une inscription du participant source est en conflit avec une inscription du participant cible.',
          PARTICIPANT_MERGE_CONCURRENT_MODIFICATION:
            'La fusion a été interrompue par une modification concurrente. Veuillez réessayer.',
        }),
      );
    }
  }

  return (
    <Dialog
      open
      title="Fusionner ce participant"
      description={`La fiche « ${participant.firstName} ${participant.lastName} » sera désactivée et ses inscriptions seront rattachées au participant cible.`}
      onClose={close}
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={close} disabled={mergeMutation.isPending}>
            Annuler
          </Button>
          <Button
            variant="danger"
            onClick={() => void handleMerge()}
            loading={mergeMutation.isPending}
            disabled={targetId.length === 0}
          >
            Fusionner définitivement
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="rounded-md border border-warning-border bg-warning-soft px-3 py-2 text-sm leading-5 text-warning">
          La fusion est irréversible. Le backend refuse la fusion si la source possède des check-ins
          ou un historique financier, ou si une inscription est en conflit avec la cible.
        </div>

        {error === null ? null : (
          <p
            className="rounded-md border border-danger-border bg-danger-soft px-3 py-2 text-sm text-danger"
            role="alert"
          >
            {error}
          </p>
        )}

        <div>
          <label htmlFor="merge-search" className="mb-1 block text-sm font-medium text-foreground">
            Rechercher le participant cible
          </label>
          <div className="relative">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            />
            <Input
              id="merge-search"
              type="search"
              className="pl-9"
              placeholder="Nom, prénom ou e-mail (2 caractères minimum)"
              value={search}
              data-autofocus
              onChange={(event) => {
                setSearch(event.target.value);
                setTargetId('');
              }}
            />
          </div>
        </div>

        {!searchEnabled ? (
          <p className="text-sm text-muted-foreground">
            Saisissez au moins 2 caractères pour rechercher un participant.
          </p>
        ) : searchQuery.isPending ? (
          <LoadingLine message="Recherche des participants…" />
        ) : searchQuery.isError ? (
          <div className="space-y-2">
            <p className="text-sm text-danger" role="alert">
              {getApiErrorMessage(searchQuery.error, 'La recherche a échoué.')}
            </p>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                void searchQuery.refetch();
              }}
            >
              Réessayer
            </Button>
          </div>
        ) : candidates.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Aucun participant actif ne correspond à cette recherche.
          </p>
        ) : (
          <fieldset>
            <legend className="mb-2 text-sm font-medium text-foreground">Participant cible</legend>
            <div className="max-h-64 space-y-2 overflow-y-auto">
              {candidates.map((candidate) => (
                <label
                  key={candidate.id}
                  className="flex cursor-pointer items-start gap-3 rounded-lg border border-border px-3 py-2.5 hover:bg-muted/40"
                >
                  <input
                    type="radio"
                    name="merge-target"
                    className="mt-1"
                    value={candidate.id}
                    checked={targetId === candidate.id}
                    onChange={() => setTargetId(candidate.id)}
                  />
                  <span>
                    <span className="block text-sm font-medium text-foreground">
                      {candidate.firstName} {candidate.lastName}
                    </span>
                    <span className="block text-xs text-muted-foreground">{candidate.email}</span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
        )}
      </div>
    </Dialog>
  );
}

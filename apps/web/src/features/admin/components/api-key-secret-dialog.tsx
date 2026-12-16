import { useEffect, useState } from 'react';
import { Check, Copy, KeyRound } from 'lucide-react';
import { Dialog } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

interface ApiKeySecretDialogProps {
  keyName: string;
  secret: string;
  replacedKeyId?: string;
  onClose: () => void;
}

export function ApiKeySecretDialog({
  keyName,
  secret,
  replacedKeyId,
  onClose,
}: ApiKeySecretDialogProps) {
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState<string | null>(null);

  useEffect(() => {
    setCopied(false);
    setCopyError(null);
  }, [secret]);

  async function handleCopy(): Promise<void> {
    if (navigator.clipboard === undefined) {
      setCopyError('Le presse-papiers n’est pas disponible dans ce navigateur.');
      return;
    }

    try {
      await navigator.clipboard.writeText(secret);
      setCopied(true);
      setCopyError(null);
    } catch {
      setCopyError('La copie a échoué. Sélectionnez le secret puis copiez-le manuellement.');
    }
  }

  return (
    <Dialog
      open
      title="Clé d’API créée"
      description={`${keyName} — conservez ce secret maintenant.`}
      onClose={onClose}
      footer={<Button onClick={onClose}>J’ai enregistré la clé</Button>}
    >
      <div className="space-y-4">
        {replacedKeyId === undefined ? null : (
          <p className="rounded-md border border-info-border bg-info-soft px-3 py-2 text-sm text-info">
            L’ancienne clé a été révoquée immédiatement. Mettez à jour toute référence
            administrative connue.
          </p>
        )}

        <div
          className="rounded-md border border-warning-border bg-warning-soft px-3 py-2 text-sm text-warning"
          role="alert"
        >
          Ce secret ne sera plus jamais affiché. Le stocker dans un gestionnaire de secrets sûr.
        </div>

        <div>
          <label htmlFor="api-key-secret" className="text-sm font-medium text-foreground">
            Secret de la clé
          </label>
          <div className="mt-1.5 flex flex-col gap-2 sm:flex-row">
            <Input
              id="api-key-secret"
              value={secret}
              readOnly
              className="font-mono text-xs"
              onFocus={(event) => {
                event.currentTarget.select();
              }}
            />
            <Button
              type="button"
              variant="secondary"
              className="shrink-0"
              icon={copied ? <Check className="size-4" /> : <Copy className="size-4" />}
              onClick={() => {
                void handleCopy();
              }}
            >
              {copied ? 'Copié' : 'Copier'}
            </Button>
          </div>
          {copyError === null ? null : (
            <p className="mt-1 text-xs leading-5 text-danger" role="alert">
              {copyError}
            </p>
          )}
        </div>

        <p className="flex items-start gap-2 text-xs leading-5 text-muted-foreground">
          <KeyRound aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          La clé est stockée sous forme hachée côté serveur. Elle ne peut pas être récupérée après
          la fermeture de cette fenêtre.
        </p>
      </div>
    </Dialog>
  );
}

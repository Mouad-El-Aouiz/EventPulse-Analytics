import { Ban, RefreshCw } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Table, TableShell, TBody, Td, Th, THead, Tr } from '@/components/ui/table';
import type { ApiKeyView } from '@/features/organizations/organizations.types';
import { formatDateTime } from '@/lib/format/dates';
import { isApiKeyExpired } from '../utils/admin-validation';

export type ApiKeyPendingAction = {
  keyId: string;
  action: 'revoke' | 'rotate';
} | null;

interface ApiKeysTableProps {
  apiKeys: ApiKeyView[];
  pending: ApiKeyPendingAction;
  onRevoke: (apiKey: ApiKeyView) => void;
  onRotate: (apiKey: ApiKeyView) => void;
}

function ApiKeyStateBadge({ apiKey }: { apiKey: ApiKeyView }) {
  if (apiKey.status === 'REVOKED') {
    return <Badge tone="muted">Révoquée</Badge>;
  }

  if (isApiKeyExpired(apiKey)) {
    return <Badge tone="danger">Expirée</Badge>;
  }

  return <Badge tone="success">Active</Badge>;
}

export function ApiKeysTable({ apiKeys, pending, onRevoke, onRotate }: ApiKeysTableProps) {
  return (
    <TableShell>
      <Table>
        <THead>
          <Tr>
            <Th>Clé</Th>
            <Th>Statut</Th>
            <Th>Scopes</Th>
            <Th>Dernière utilisation</Th>
            <Th>Expiration</Th>
            <Th className="text-right">Actions</Th>
          </Tr>
        </THead>
        <TBody>
          {apiKeys.map((apiKey) => {
            const expired = isApiKeyExpired(apiKey);
            const canRotate = apiKey.status === 'ACTIVE' && !expired;
            const canRevoke = apiKey.status === 'ACTIVE';
            const revoking = pending?.keyId === apiKey.id && pending.action === 'revoke';
            const rotating = pending?.keyId === apiKey.id && pending.action === 'rotate';

            return (
              <Tr key={apiKey.id}>
                <Td>
                  <p className="font-medium text-foreground">{apiKey.name}</p>
                  <p className="mt-0.5 font-mono text-xs text-muted-foreground">
                    {apiKey.keyPrefix}…
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    Créée le {formatDateTime(apiKey.createdAt)}
                  </p>
                </Td>
                <Td>
                  <ApiKeyStateBadge apiKey={apiKey} />
                </Td>
                <Td>
                  <div className="flex flex-wrap gap-1">
                    {apiKey.scopes.map((scope) => (
                      <code
                        key={scope}
                        className="rounded border border-border bg-muted px-1.5 py-0.5 text-xs text-foreground"
                      >
                        {scope}
                      </code>
                    ))}
                  </div>
                </Td>
                <Td className="whitespace-nowrap text-xs text-muted-foreground">
                  {apiKey.lastUsedAt === null ? 'Jamais' : formatDateTime(apiKey.lastUsedAt)}
                </Td>
                <Td className="whitespace-nowrap text-xs text-muted-foreground">
                  {apiKey.expiresAt === null ? 'Sans expiration' : formatDateTime(apiKey.expiresAt)}
                </Td>
                <Td>
                  <div className="flex items-center justify-end gap-2">
                    {canRotate ? (
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        loading={rotating}
                        disabled={pending !== null && !rotating}
                        icon={<RefreshCw className="size-3.5" />}
                        aria-label={`Renouveler la clé ${apiKey.name}`}
                        onClick={() => onRotate(apiKey)}
                      >
                        Renouveler
                      </Button>
                    ) : null}
                    {canRevoke ? (
                      <Button
                        type="button"
                        variant="danger-outline"
                        size="sm"
                        loading={revoking}
                        disabled={pending !== null && !revoking}
                        icon={<Ban className="size-3.5" />}
                        aria-label={`Révoquer la clé ${apiKey.name}`}
                        onClick={() => onRevoke(apiKey)}
                      >
                        Révoquer
                      </Button>
                    ) : null}
                    {!canRotate && !canRevoke ? (
                      <span className="text-xs text-muted-foreground">—</span>
                    ) : null}
                  </div>
                </Td>
              </Tr>
            );
          })}
        </TBody>
      </Table>
    </TableShell>
  );
}

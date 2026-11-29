import { AuditResultBadge } from '@/components/domain/status-badges';
import { LinkButton } from '@/components/ui/link-button';
import { Table, TableShell, TBody, Td, Th, THead, Tr } from '@/components/ui/table';
import { AUDIT_CATEGORY_LABELS } from '@/lib/labels';
import { formatDateTime } from '@/lib/format/dates';
import type { AuditLogView } from '../audit-logs.types';

function shortId(value: string): string {
  return value.length > 12 ? `${value.slice(0, 8)}…` : value;
}

interface AuditLogTableProps {
  logs: AuditLogView[];
  currentUserId: string;
}

export function AuditLogTable({ logs, currentUserId }: AuditLogTableProps) {
  return (
    <TableShell>
      <Table>
        <THead>
          <Tr>
            <Th>Date</Th>
            <Th>Catégorie</Th>
            <Th>Action</Th>
            <Th>Ressource</Th>
            <Th>Acteur</Th>
            <Th>Résultat</Th>
            <Th className="text-right">Détails</Th>
          </Tr>
        </THead>
        <TBody>
          {logs.map((log) => (
            <Tr key={log.id}>
              <Td className="whitespace-nowrap text-xs text-muted-foreground">
                {formatDateTime(log.createdAt)}
              </Td>
              <Td className="whitespace-nowrap text-xs font-medium">
                {AUDIT_CATEGORY_LABELS[log.category]}
              </Td>
              <Td>
                <code className="rounded border border-border bg-muted px-1.5 py-0.5 text-xs text-foreground">
                  {log.actionType}
                </code>
              </Td>
              <Td>
                <p className="text-xs text-foreground">{log.resourceType}</p>
                {log.resourceId === null ? null : (
                  <p
                    className="mt-0.5 font-mono text-xs text-muted-foreground"
                    title={log.resourceId}
                  >
                    {shortId(log.resourceId)}
                  </p>
                )}
              </Td>
              <Td>
                {log.actorUserId === null ? (
                  <span className="text-xs text-muted-foreground">Système</span>
                ) : (
                  <span className="font-mono text-xs text-foreground" title={log.actorUserId}>
                    {log.actorUserId === currentUserId ? 'Vous' : shortId(log.actorUserId)}
                  </span>
                )}
              </Td>
              <Td>
                <AuditResultBadge result={log.result} />
              </Td>
              <Td>
                <div className="flex justify-end">
                  <LinkButton
                    to={`/admin/audit/${log.id}`}
                    variant="ghost"
                    size="sm"
                    aria-label={`Voir le détail de l’événement ${log.actionType}`}
                  >
                    Détails
                  </LinkButton>
                </div>
              </Td>
            </Tr>
          ))}
        </TBody>
      </Table>
    </TableShell>
  );
}

import { Table, TableShell, TBody, Td, Th, THead, Tr } from '@/components/ui/table';
import {
  KPI_FAMILY_LABELS,
  KPI_SCOPE_LABELS,
  KPI_UNIT_LABELS,
  type KpiDefinition,
} from '../analytics.types';

export function KpiDefinitionsTable({ definitions }: { definitions: KpiDefinition[] }) {
  return (
    <section aria-labelledby="kpi-definitions-title" className="space-y-3">
      <div>
        <h2 id="kpi-definitions-title" className="text-base font-semibold text-foreground">
          Définitions des indicateurs
        </h2>
        <p className="mt-1 text-xs leading-5 text-muted-foreground">
          Catalogue exposé par l’API Analytics. Les calculs restent entièrement côté serveur.
        </p>
      </div>
      <TableShell>
        <Table className="min-w-[760px]">
          <THead>
            <tr>
              <Th>Code</Th>
              <Th>Indicateur</Th>
              <Th>Famille</Th>
              <Th>Unité</Th>
              <Th>Portée</Th>
              <Th>Date de référence</Th>
            </tr>
          </THead>
          <TBody>
            {definitions.map((definition) => (
              <Tr key={definition.code}>
                <Td className="font-mono text-xs">{definition.code}</Td>
                <Td className="font-medium text-foreground">{definition.name}</Td>
                <Td className="text-xs text-muted-foreground">
                  {KPI_FAMILY_LABELS[definition.family]}
                </Td>
                <Td className="text-xs text-muted-foreground">
                  {KPI_UNIT_LABELS[definition.unit]}
                </Td>
                <Td className="text-xs text-muted-foreground">
                  {KPI_SCOPE_LABELS[definition.scopeKind]}
                </Td>
                <Td className="font-mono text-xs text-muted-foreground">{definition.dateField}</Td>
              </Tr>
            ))}
          </TBody>
        </Table>
      </TableShell>
    </section>
  );
}

import type { Prisma } from '@prisma/client';

export async function lockParticipant(
  tx: Prisma.TransactionClient,
  organizationId: string,
  participantId: string,
): Promise<boolean> {
  const rows = await tx.$queryRaw<Array<{ id: string }>>`
    SELECT "id"
    FROM "participants"
    WHERE "organization_id" = ${organizationId}::uuid
      AND "id" = ${participantId}::uuid
    FOR UPDATE
  `;

  return rows.length > 0;
}

export async function lockParticipants(
  tx: Prisma.TransactionClient,
  organizationId: string,
  participantIds: readonly [string, string],
): Promise<void> {
  const ordered = [...participantIds].sort();

  for (const participantId of ordered) {
    await lockParticipant(tx, organizationId, participantId);
  }
}

import { Prisma, type Export, type PrismaClient } from '@prisma/client';
import type { ExportListOptions } from './exports.types.js';

export interface ExportCreateData {
  organizationId: string;
  requestedByUserId: string;
  reportType: Export['reportType'];
  format: Export['format'];
  parameters: Prisma.InputJsonValue;
  pseudonymized: boolean;
}

export interface ExportUpdateData {
  status?: Export['status'];
  storageKey?: string | null;
  fileSizeBytes?: bigint | null;
  expiresAt?: Date | null;
  generatedAt?: Date | null;
  downloadedAt?: Date | null;
  errorMessage?: string | null;
}

export class ExportsRepository {
  constructor(private readonly client: PrismaClient) {}

  create(data: ExportCreateData): Promise<Export> {
    return this.client.export.create({ data });
  }

  findById(organizationId: string, exportId: string): Promise<Export | null> {
    return this.client.export.findFirst({ where: { id: exportId, organizationId } });
  }

  findByIdUnscoped(exportId: string): Promise<Export | null> {
    return this.client.export.findUnique({ where: { id: exportId } });
  }

  async findByIdempotencyKey(
    organizationId: string,
    requestedByUserId: string,
    idempotencyKey: string,
  ): Promise<Export | null> {
    const rows = await this.client.$queryRaw<Array<{ id: string }>>(Prisma.sql`
      SELECT id
      FROM exports
      WHERE organization_id = ${organizationId}::uuid
        AND requested_by_user_id = ${requestedByUserId}::uuid
        AND parameters->>'idempotencyKey' = ${idempotencyKey}
      ORDER BY created_at DESC
      LIMIT 1
    `);
    const row = rows[0];

    return row === undefined ? null : this.findByIdUnscoped(row.id);
  }

  list(organizationId: string, options: ExportListOptions): Promise<Export[]> {
    const conditions: Prisma.ExportWhereInput[] = [];

    if (options.filters.reportType !== undefined) {
      conditions.push({ reportType: options.filters.reportType });
    }

    if (options.filters.status !== undefined) {
      conditions.push({ status: options.filters.status });
    }

    if (
      options.filters.requestedByUserId !== undefined &&
      options.filters.requestedByUserId !== null
    ) {
      conditions.push({ requestedByUserId: options.filters.requestedByUserId });
    }

    if (options.cursor !== null) {
      conditions.push({
        OR: [
          { createdAt: { lt: options.cursor.value } },
          { createdAt: options.cursor.value, id: { lt: options.cursor.id } },
        ],
      });
    }

    return this.client.export.findMany({
      where: { organizationId, AND: conditions },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: options.limit + 1,
    });
  }

  update(organizationId: string, exportId: string, data: ExportUpdateData): Promise<Export> {
    return this.client.export.update({ where: { id: exportId, organizationId }, data });
  }

  async claimForProcessing(organizationId: string, exportId: string): Promise<boolean> {
    const result = await this.client.export.updateMany({
      where: {
        id: exportId,
        organizationId,
        status: { in: ['PENDING', 'PROCESSING'] },
      },
      data: { status: 'PROCESSING' },
    });

    return result.count > 0;
  }

  delete(organizationId: string, exportId: string): Promise<void> {
    return this.client.export
      .delete({ where: { id: exportId, organizationId } })
      .then(() => undefined);
  }

  findOrganization(
    organizationId: string,
  ): Promise<{ name: string; timezone: string; exportRetentionDays: number } | null> {
    return this.client.organization.findUnique({
      where: { id: organizationId },
      select: { name: true, timezone: true, exportRetentionDays: true },
    });
  }

  async markExpired(organizationId: string, exportId: string): Promise<boolean> {
    const result = await this.client.export.updateMany({
      where: { id: exportId, organizationId, status: 'COMPLETED' },
      data: { status: 'EXPIRED' },
    });

    return result.count > 0;
  }

  findExpiredCompleted(
    now: Date,
    limit: number,
  ): Promise<Array<Pick<Export, 'id' | 'organizationId' | 'storageKey'>>> {
    return this.client.export.findMany({
      where: { status: 'COMPLETED', expiresAt: { lte: now } },
      select: { id: true, organizationId: true, storageKey: true },
      orderBy: [{ expiresAt: 'asc' }, { id: 'asc' }],
      take: limit,
    });
  }
}

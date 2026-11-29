import type { RequestHandler } from 'express';
import { paginatedResponse, singleResponse } from '../../http/responses.js';
import { requestMetadata, requireActor } from '../../shared/http/request-context.js';
import { readImportUpload } from './import-upload.js';
import type { ImportsService } from './imports.service.js';
import type { ImportListQuery, ImportParams, SignedContentQuery } from './imports.schemas.js';

export class ImportsController {
  constructor(
    private readonly service: ImportsService,
    private readonly maxFileBytes: number,
  ) {}

  readonly previewImport: RequestHandler = async (req, res) => {
    const upload = await readImportUpload(req, this.maxFileBytes);
    const preview = await this.service.preview(requireActor(req), upload);

    res.status(200).json(singleResponse(preview));
  };

  readonly createImport: RequestHandler = async (req, res) => {
    const upload = await readImportUpload(req, this.maxFileBytes);
    const result = await this.service.upload(requireActor(req), upload, requestMetadata(req));

    if (!result.created) {
      res.status(200).json(singleResponse(result.preview));
      return;
    }

    res
      .status(202)
      .location(`/api/v1/imports/${result.import.id}`)
      .json(singleResponse(result.import));
  };

  readonly listImports: RequestHandler = async (req, res) => {
    const query = req.query as unknown as ImportListQuery;
    const page = await this.service.list(requireActor(req), query);

    res
      .status(200)
      .json(paginatedResponse(page.items, { limit: query.limit, nextCursor: page.nextCursor }));
  };

  readonly getImport: RequestHandler = async (req, res) => {
    const { importId } = req.params as ImportParams;
    const record = await this.service.get(requireActor(req), importId);

    res.status(200).json(singleResponse(record));
  };

  readonly downloadErrorReport: RequestHandler = async (req, res) => {
    const { importId } = req.params as ImportParams;
    const location = await this.service.getErrorReportLocation(
      requireActor(req),
      importId,
      requestMetadata(req),
    );

    res.redirect(302, location);
  };

  readonly readErrorReportContent: RequestHandler = async (req, res) => {
    const { importId } = req.params as ImportParams;
    const query = req.query as unknown as SignedContentQuery;
    const { buffer, filename } = await this.service.readErrorReportContent(importId, query);

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).send(buffer);
  };
}

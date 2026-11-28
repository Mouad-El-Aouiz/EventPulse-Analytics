import { Readable } from 'node:stream';
import type { Request } from 'express';
import { describe, expect, it } from 'vitest';
import { AppError } from '../../../src/errors/app-error.js';
import { decodeUtf8Csv, readImportUpload } from '../../../src/modules/imports/import-upload.js';

const BOUNDARY = 'eventpulse-test-boundary';

function multipartBody(parts: string[]): string {
  return parts.map((part) => `--${BOUNDARY}\r\n${part}`).join('') + `--${BOUNDARY}--\r\n`;
}

function field(name: string, value: string): string {
  return `Content-Disposition: form-data; name="${name}"\r\n\r\n${value}\r\n`;
}

function file(
  content: string | Buffer,
  filename = 'participants.csv',
  mime = 'text/csv',
  name = 'file',
): string {
  const disposition = `Content-Disposition: form-data; name="${name}"; filename="${filename}"`;
  return `${disposition}\r\nContent-Type: ${mime}\r\n\r\n${content.toString()}\r\n`;
}

function fakeRequest(contentType: string | undefined, body: string | Buffer): Request {
  const stream = Readable.from([Buffer.isBuffer(body) ? body : Buffer.from(body, 'utf8')]);
  Object.assign(stream, {
    headers: contentType === undefined ? {} : { 'content-type': contentType },
  });
  return stream as unknown as Request;
}

function multipartRequest(
  parts: string[],
  maxBytes = 1_024,
): Promise<Awaited<ReturnType<typeof readImportUpload>>> {
  return readImportUpload(
    fakeRequest(`multipart/form-data; boundary=${BOUNDARY}`, multipartBody(parts)),
    maxBytes,
  );
}

async function rejection(promise: Promise<unknown>): Promise<AppError> {
  try {
    await promise;
  } catch (error) {
    expect(error).toBeInstanceOf(AppError);
    return error as AppError;
  }

  throw new Error('Expected the upload to be rejected');
}

describe('readImportUpload', () => {
  it('reads one CSV part and its fields', async () => {
    const csv = 'first_name,last_name,email\nAda,Lovelace,ada@example.com\n';
    const upload = await multipartRequest([
      field('type', 'PARTICIPANTS'),
      field('duplicateStrategy', 'SKIP'),
      file(csv),
    ]);

    expect(upload.fields).toEqual({ type: 'PARTICIPANTS', duplicateStrategy: 'SKIP' });
    expect(upload.filename).toBe('participants.csv');
    expect(upload.contentType).toBe('text/csv');
    expect(upload.data.toString('utf8')).toBe(csv);
  });

  it('accepts an uppercase .CSV extension', async () => {
    const upload = await multipartRequest([file('a,b\n', 'Participants.CSV')]);

    expect(upload.filename).toBe('Participants.CSV');
  });

  it('accepts the Windows text/csv alias application/vnd.ms-excel', async () => {
    const upload = await multipartRequest([
      file('a,b\n', 'participants.csv', 'application/vnd.ms-excel'),
    ]);

    expect(upload.contentType).toBe('application/vnd.ms-excel');
  });

  it('strips directories from the uploaded filename', async () => {
    const upload = await multipartRequest([
      file('a,b\n', String.raw`C:\Users\ada\participants.csv`),
    ]);

    expect(upload.filename).toBe('participants.csv');
  });

  it('rejects XLSX uploads with a dedicated format error', async () => {
    const error = await rejection(multipartRequest([file('not-really-xlsx', 'participants.xlsx')]));

    expect(error.statusCode).toBe(415);
    expect(error.code).toBe('IMP_UNSUPPORTED_FORMAT');
  });

  it('rejects filenames without a .csv extension', async () => {
    const error = await rejection(multipartRequest([file('a,b\n', 'participants.txt')]));

    expect(error.statusCode).toBe(415);
    expect(error.code).toBe('IMP_UNSUPPORTED_FORMAT');
  });

  it('rejects unsupported MIME types', async () => {
    const error = await rejection(
      multipartRequest([file('a,b\n', 'participants.csv', 'application/pdf')]),
    );

    expect(error.statusCode).toBe(415);
    expect(error.code).toBe('IMP_UNSUPPORTED_MEDIA_TYPE');
  });

  it('rejects requests that are not multipart/form-data', async () => {
    const error = await rejection(
      readImportUpload(fakeRequest('application/json', '{"type":"PARTICIPANTS"}'), 1_024),
    );

    expect(error.statusCode).toBe(415);
    expect(error.code).toBe('IMP_UNSUPPORTED_MEDIA_TYPE');
  });

  it('rejects a file larger than the configured limit', async () => {
    const error = await rejection(multipartRequest([file('x'.repeat(200))], 16));

    expect(error.statusCode).toBe(413);
    expect(error.code).toBe('IMP_FILE_TOO_LARGE');
  });

  it('rejects an upload without a file part', async () => {
    const error = await rejection(multipartRequest([field('type', 'PARTICIPANTS')]));

    expect(error.statusCode).toBe(400);
    expect(error.code).toBe('IMP_FIELD_MISSING');
  });

  it('rejects an empty file', async () => {
    const error = await rejection(multipartRequest([file('')]));

    expect(error.statusCode).toBe(400);
    expect(error.code).toBe('IMP_FILE_INVALID');
  });
});

describe('decodeUtf8Csv', () => {
  it('decodes UTF-8 and strips a leading BOM', () => {
    expect(decodeUtf8Csv(Buffer.from('\uFEFFemail\nada@example.com\n', 'utf8'))).toBe(
      'email\nada@example.com\n',
    );
  });

  it('rejects invalid UTF-8 instead of replacing bytes', () => {
    expect(() => decodeUtf8Csv(Buffer.from([0xff, 0xfe, 0x00]))).toThrowError(
      expect.objectContaining({ code: 'IMP_FILE_INVALID' }),
    );
  });
});

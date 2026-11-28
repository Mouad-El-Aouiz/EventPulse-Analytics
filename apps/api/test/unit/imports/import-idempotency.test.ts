import { describe, expect, it } from 'vitest';
import { normalizeCsvText } from '../../../src/modules/imports/csv.js';
import { importIdempotencyKey } from '../../../src/modules/imports/imports.service.js';

const ORGANIZATION_ID = '00000000-0000-4000-8000-000000000001';

describe('importIdempotencyKey', () => {
  it('returns a deterministic SHA-256 hex digest', () => {
    const key = importIdempotencyKey('PARTICIPANTS', ORGANIZATION_ID, 'v1', 'a,b\n1,2\n');

    expect(key).toMatch(/^[0-9a-f]{64}$/);
    expect(importIdempotencyKey('PARTICIPANTS', ORGANIZATION_ID, 'v1', 'a,b\n1,2\n')).toBe(key);
  });

  it('changes when the type, organization, schema version or content changes', () => {
    const base = importIdempotencyKey('PARTICIPANTS', ORGANIZATION_ID, 'v1', 'a,b\n1,2\n');

    expect(importIdempotencyKey('REGISTRATIONS', ORGANIZATION_ID, 'v1', 'a,b\n1,2\n')).not.toBe(
      base,
    );
    expect(
      importIdempotencyKey(
        'PARTICIPANTS',
        '00000000-0000-4000-8000-000000000002',
        'v1',
        'a,b\n1,2\n',
      ),
    ).not.toBe(base);
    expect(importIdempotencyKey('PARTICIPANTS', ORGANIZATION_ID, 'v2', 'a,b\n1,2\n')).not.toBe(
      base,
    );
    expect(importIdempotencyKey('PARTICIPANTS', ORGANIZATION_ID, 'v1', 'a,b\n1,3\n')).not.toBe(
      base,
    );
  });

  it('is independent of the filename, event and upload timestamp', () => {
    const content = 'first_name,last_name,email\nAda,Lovelace,ada@example.com\n';

    // The hash only covers schema version, type, organization and content.
    const first = importIdempotencyKey('PARTICIPANTS', ORGANIZATION_ID, 'v1', content);
    const second = importIdempotencyKey('PARTICIPANTS', ORGANIZATION_ID, 'v1', content);

    expect(first).toBe(second);
  });

  it('treats BOM/CRLF variants as the same document once normalized', () => {
    const lf = 'first_name,last_name,email\nAda,Lovelace,ada@example.com\n';
    const crlf = '\uFEFFfirst_name,last_name,email\r\nAda,Lovelace,ada@example.com \r\n';

    expect(importIdempotencyKey('PARTICIPANTS', ORGANIZATION_ID, 'v1', normalizeCsvText(lf))).toBe(
      importIdempotencyKey('PARTICIPANTS', ORGANIZATION_ID, 'v1', normalizeCsvText(crlf)),
    );
  });
});

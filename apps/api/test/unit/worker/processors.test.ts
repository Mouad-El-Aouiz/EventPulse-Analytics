import { describe, expect, it, vi } from 'vitest';
import {
  getJobProcessor,
  hasJobProcessor,
  registerJobProcessor,
  type JobProcessor,
} from '../../../src/worker/processors.js';

describe('job processor registry', () => {
  it('registers and resolves a processor by job name', async () => {
    const processor: JobProcessor = vi.fn(async () => undefined);

    expect(hasJobProcessor('test.process.registered')).toBe(false);
    registerJobProcessor('test.process.registered', processor);
    expect(hasJobProcessor('test.process.registered')).toBe(true);
    expect(getJobProcessor('test.process.registered')).toBe(processor);
  });

  it('refuses to register two processors for the same job', () => {
    registerJobProcessor('test.process.duplicate', async () => undefined);

    expect(() => registerJobProcessor('test.process.duplicate', async () => undefined)).toThrow(
      'A processor is already registered for job "test.process.duplicate"',
    );
  });

  it('throws when a processor is missing', () => {
    expect(() => getJobProcessor('test.process.missing')).toThrow(
      'No processor registered for job "test.process.missing"',
    );
  });
});

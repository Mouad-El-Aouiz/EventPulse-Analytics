import type { Job } from 'bullmq';

export type JobProcessor = (job: Job) => Promise<void>;

const processors = new Map<string, JobProcessor>();

export function registerJobProcessor(jobName: string, processor: JobProcessor): void {
  if (processors.has(jobName)) {
    throw new Error(`A processor is already registered for job "${jobName}"`);
  }

  processors.set(jobName, processor);
}

export function getJobProcessor(jobName: string): JobProcessor {
  const processor = processors.get(jobName);

  if (processor === undefined) {
    throw new Error(`No processor registered for job "${jobName}"`);
  }

  return processor;
}

export function hasJobProcessor(jobName: string): boolean {
  return processors.has(jobName);
}

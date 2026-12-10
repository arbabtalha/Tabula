/**
 * Processing engine facade: runs jobs in a Web Worker when the environment
 * supports one, otherwise falls back to synchronous in-thread execution
 * (tests, very old browsers). Callers never touch the worker directly.
 */
import { parseCsvText } from './csv';
import { analyzeQuality } from './quality';
import { applyOps } from './cleanOps';
import { toCsv } from './export';
import type {
  CleaningOp,
  Dataset,
  ExportOptions,
  ParseOptions,
  ParseResult,
  QualityReportData,
  OpStats,
} from '../types';
import type { WorkerRequest, WorkerResponse, WorkerResult } from '../workers/protocol';

export interface Engine {
  parse(text: string, options: ParseOptions, info: { fileName: string; fileSize: number }): Promise<ParseResult>;
  profile(dataset: Dataset): Promise<QualityReportData>;
  apply(dataset: Dataset, ops: CleaningOp[]): Promise<{ dataset: Dataset; stats: OpStats }>;
  export(dataset: Dataset, options: ExportOptions): Promise<string>;
  dispose(): void;
}

/** Synchronous engine (tests / fallback). */
export function createSyncEngine(): Engine {
  return {
    async parse(text, options, info) {
      return parseCsvText(text, options, info);
    },
    async profile(dataset) {
      return analyzeQuality(dataset);
    },
    async apply(dataset, ops) {
      return applyOps(dataset, ops);
    },
    async export(dataset, options) {
      return toCsv(dataset, options);
    },
    dispose() {
      /* nothing to release */
    },
  };
}

type Pending = {
  resolve: (value: WorkerResult) => void;
  reject: (reason: Error) => void;
};

type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;
type WorkerRequestInput = DistributiveOmit<WorkerRequest, 'id'>;

/** Worker-backed engine. */
export function createWorkerEngine(): Engine {
  const worker = new Worker(new URL('../workers/process.worker.ts', import.meta.url), {
    type: 'module',
  });
  const pending = new Map<number, Pending>();
  let nextId = 1;

  worker.onmessage = (event: MessageEvent<WorkerResponse>) => {
    const msg = event.data;
    const entry = pending.get(msg.id);
    if (!entry) return;
    pending.delete(msg.id);
    if (msg.type === 'result') entry.resolve(msg.payload);
    else entry.reject(new Error(msg.message));
  };

  worker.onerror = () => {
    const err = new Error('worker error');
    for (const [, entry] of pending) entry.reject(err);
    pending.clear();
  };

  function send(req: WorkerRequestInput): Promise<WorkerResult> {
    const id = nextId++;
    return new Promise((resolve, reject) => {
      pending.set(id, { resolve, reject });
      worker.postMessage({ ...req, id } satisfies WorkerRequest);
    });
  }

  return {
    async parse(text, options, info) {
      const r = await send({ type: 'parse', text, options, fileName: info.fileName, fileSize: info.fileSize });
      if (r.kind !== 'parse') throw new Error('engine: wrong result kind');
      return r.result;
    },
    async profile(dataset) {
      const r = await send({ type: 'profile', dataset });
      if (r.kind !== 'profile') throw new Error('engine: wrong result kind');
      return r.report;
    },
    async apply(dataset, ops) {
      const r = await send({ type: 'apply', dataset, ops });
      if (r.kind !== 'apply') throw new Error('engine: wrong result kind');
      return { dataset: r.dataset, stats: r.stats };
    },
    async export(dataset, options) {
      const r = await send({ type: 'export', dataset, options });
      if (r.kind !== 'export') throw new Error('engine: wrong result kind');
      return r.csv;
    },
    dispose() {
      worker.terminate();
      pending.clear();
    },
  };
}

export function createEngine(): Engine {
  if (typeof Worker !== 'undefined') {
    try {
      return createWorkerEngine();
    } catch {
      return createSyncEngine();
    }
  }
  return createSyncEngine();
}

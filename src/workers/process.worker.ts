/**
 * Tabula processing worker.
 * Receives plain JSON-able messages, runs the pure library functions and
 * posts results back. No network access, no storage — same privacy model
 * as the main thread.
 */
import { parseCsvText } from '../lib/csv';
import { analyzeQuality } from '../lib/quality';
import { applyOps } from '../lib/cleanOps';
import { toCsv } from '../lib/export';
import type { WorkerRequest, WorkerResponse, WorkerResult } from './protocol';

const ctx = self as unknown as DedicatedWorkerGlobalScope;

ctx.onmessage = (event: MessageEvent<WorkerRequest>) => {
  const msg = event.data;
  try {
    let payload: WorkerResult;
    switch (msg.type) {
      case 'parse': {
        payload = {
          kind: 'parse',
          result: parseCsvText(msg.text, msg.options, {
            fileName: msg.fileName,
            fileSize: msg.fileSize,
          }),
        };
        break;
      }
      case 'profile': {
        payload = { kind: 'profile', report: analyzeQuality(msg.dataset) };
        break;
      }
      case 'apply': {
        payload = {
          kind: 'apply',
          ...applyOps(msg.dataset, msg.ops),
        };
        break;
      }
      case 'export': {
        payload = { kind: 'export', csv: toCsv(msg.dataset, msg.options) };
        break;
      }
    }
    const response: WorkerResponse = { id: msg.id, type: 'result', payload };
    ctx.postMessage(response);
  } catch (err) {
    const response: WorkerResponse = {
      id: msg.id,
      type: 'error',
      message: err instanceof Error ? err.message : String(err),
    };
    ctx.postMessage(response);
  }
};

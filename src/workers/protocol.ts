/**
 * Shared worker protocol types. The worker runs parse/profile/clean/export
 * off the main thread so the UI stays responsive on low-memory devices.
 */
import type {
  CleaningOp,
  Dataset,
  ExportOptions,
  ParseOptions,
  ParseResult,
  QualityReportData,
  OpStats,
} from '../types';

export type WorkerRequest =
  | { id: number; type: 'parse'; text: string; options: ParseOptions; fileName: string; fileSize: number }
  | { id: number; type: 'profile'; dataset: Dataset }
  | { id: number; type: 'apply'; dataset: Dataset; ops: CleaningOp[] }
  | { id: number; type: 'export'; dataset: Dataset; options: ExportOptions };

export type WorkerResponse =
  | { id: number; type: 'result'; payload: WorkerResult }
  | { id: number; type: 'error'; message: string };

export type WorkerResult =
  | { kind: 'parse'; result: ParseResult }
  | { kind: 'profile'; report: QualityReportData }
  | { kind: 'apply'; dataset: Dataset; stats: OpStats }
  | { kind: 'export'; csv: string };

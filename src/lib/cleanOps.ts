/**
 * The cleaning engine. Every operation is a pure function over a Dataset with
 * copy-on-write columns (unchanged columns are shared, not copied) so history
 * stays affordable on low-memory devices.
 *
 * Change tracking is memory-bounded: per-row flags are one byte per row,
 * removed-row indexes and cell-change samples are capped with exact counters.
 */
import type {
  CleaningOp,
  Dataset,
  OpPreview,
  OpPreviewSample,
  OpStats,
  Column,
} from '../types';
import { isNumericValue, isValidEmail, parseDateLoose, parseNumeric } from './quality';

const MAX_CELL_SAMPLES = 200;
const PREVIEW_SAMPLE_CAP = 50;
const MAX_REMOVED_SAMPLES = 10_000;

export interface ChangeRecord {
  /** Per-row flag: 1 when the row's cells changed (bounded: 1 byte/row). */
  rowChanged: Uint8Array;
  /** Exact number of rows removed. */
  removedCount: number;
  /** Sample of removed old-row indexes (capped). */
  removedRows: number[];
  /** Exact number of changed cells. */
  cellsChanged: number;
  /** Samples of cell changes (capped). */
  cellChanges: OpPreviewSample[];
  warnings: string[];
  dataLossKeys: string[];
  addedColumns: string[];
  removedColumns: string[];
  renamedColumns: Array<{ from: string; to: string }>;
  /** new row index -> old row index (identity for cell-level ops). */
  rowMap: number[];
}

export interface DetailedResult {
  dataset: Dataset;
  stats: OpStats;
  changes: ChangeRecord;
}

function newChange(rowCount: number): ChangeRecord {
  return {
    rowChanged: new Uint8Array(rowCount),
    removedCount: 0,
    removedRows: [],
    cellsChanged: 0,
    cellChanges: [],
    warnings: [],
    dataLossKeys: [],
    addedColumns: [],
    removedColumns: [],
    renamedColumns: [],
    rowMap: Array.from({ length: rowCount }, (_, i) => i),
  };
}

function statOf(before: Dataset, after: Dataset, cellsChanged: number): OpStats {
  return {
    rowsBefore: before.rowCount,
    rowsAfter: after.rowCount,
    colsBefore: before.columns.length,
    colsAfter: after.columns.length,
    cellsChanged,
  };
}

function targetColumns(dataset: Dataset, selected?: string[]): Column[] {
  if (!selected || selected.length === 0) return dataset.columns;
  const set = new Set(selected);
  return dataset.columns.filter((c) => set.has(c.name));
}

/** Title Case Each Word; lowercase the rest. */
function toTitleCase(v: string): string {
  return v
    .toLocaleLowerCase()
    .replace(/(^|[\s\-–—/("'([{])(\p{L})/gu, (_m, pre: string, ch: string) => pre + ch.toLocaleUpperCase());
}

function toSentenceCase(v: string): string {
  return v.toLocaleLowerCase().replace(/(\p{L})/u, (ch) => ch.toLocaleUpperCase());
}

function uniqueName(base: string, taken: Set<string>): string {
  if (!taken.has(base)) return base;
  let i = 2;
  while (taken.has(`${base}_${i}`)) i++;
  return `${base}_${i}`;
}

function fmtDate(d: Date, format: 'iso' | 'dmy' | 'mdy'): string {
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  if (format === 'iso') return `${y}-${m}-${day}`;
  if (format === 'dmy') return `${day}/${m}/${y}`;
  return `${m}/${day}/${y}`;
}

/* --------------------------------- engine --------------------------------- */

export function applyOpDetailed(dataset: Dataset, op: CleaningOp): DetailedResult {
  const changes = newChange(dataset.rowCount);
  const before = dataset;

  const mapCellwise = (
    fn: (value: string, row: number, column: string) => string | null,
    selected?: string[],
  ): Dataset => {
    const targets = new Set(targetColumns(dataset, selected).map((c) => c.name));
    const columns = dataset.columns.map((col) => {
      if (!targets.has(col.name)) return col;
      const values = col.values.slice();
      for (let r = 0; r < values.length; r++) {
        const cur = values[r] ?? '';
        const next = fn(cur, r, col.name);
        if (next !== null && next !== cur) {
          values[r] = next;
          changes.cellsChanged++;
          changes.rowChanged[r] = 1;
          if (changes.cellChanges.length < MAX_CELL_SAMPLES) {
            changes.cellChanges.push({ row: r, column: col.name, before: cur, after: next });
          }
        }
      }
      return { name: col.name, values };
    });
    return { ...dataset, columns };
  };

  const filterRows = (keep: (row: number) => boolean, lossKey?: string): Dataset => {
    const keepRows: number[] = [];
    for (let r = 0; r < dataset.rowCount; r++) {
      if (keep(r)) keepRows.push(r);
      else {
        changes.removedCount++;
        if (changes.removedRows.length < MAX_REMOVED_SAMPLES) changes.removedRows.push(r);
      }
    }
    if (changes.removedCount > 0 && lossKey) changes.dataLossKeys.push(lossKey);
    changes.rowMap = keepRows;
    const columns = dataset.columns.map((col) => ({
      name: col.name,
      values: keepRows.map((r) => col.values[r] ?? ''),
    }));
    return { ...dataset, columns, rowCount: keepRows.length };
  };

  let result: Dataset;

  switch (op.type) {
    case 'trim': {
      result = mapCellwise((v) => (v === v.trim() ? null : v.trim()), op.columns);
      break;
    }

    case 'normalizeSpaces': {
      result = mapCellwise((v) => {
        const next = v.replace(/\s+/g, ' ');
        return next === v ? null : next;
      }, op.columns);
      break;
    }

    case 'changeCase': {
      result = mapCellwise((v) => {
        if (v === '') return null;
        let next: string;
        switch (op.mode) {
          case 'upper':
            next = v.toLocaleUpperCase();
            break;
          case 'lower':
            next = v.toLocaleLowerCase();
            break;
          case 'title':
            next = toTitleCase(v);
            break;
          case 'sentence':
            next = toSentenceCase(v);
            break;
        }
        return next === v ? null : next;
      }, op.columns);
      break;
    }

    case 'removeDuplicates': {
      const keys = op.columns && op.columns.length > 0 ? op.columns : dataset.columns.map((c) => c.name);
      const keyCols = keys
        .map((k) => dataset.columns.find((c) => c.name === k))
        .filter((c): c is Column => Boolean(c));
      const seen = new Set<string>();
      result = filterRows((r) => {
        const key = keyCols.map((c) => c.values[r] ?? '').join('\u0000');
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      }, 'preview.rowsRemoved');
      break;
    }

    case 'removeEmptyRows': {
      result = filterRows(
        (r) => dataset.columns.some((c) => (c.values[r] ?? '').trim() !== ''),
        'preview.rowsRemoved',
      );
      break;
    }

    case 'removeEmptyColumns': {
      const empty = dataset.columns.filter((c) => c.values.every((v) => (v ?? '').trim() === ''));
      if (empty.length > 0) {
        const drop = new Set(empty.map((c) => c.name));
        changes.removedColumns.push(...empty.map((c) => c.name));
        changes.dataLossKeys.push('preview.columnsRemoved');
        result = {
          ...dataset,
          columns: dataset.columns.filter((c) => !drop.has(c.name)),
        };
      } else {
        result = dataset;
      }
      break;
    }

    case 'findReplace': {
      const { find, replace, caseSensitive = true, wholeCell = false } = op;
      if (find === '') {
        result = dataset;
        break;
      }
      result = mapCellwise((v) => {
        if (wholeCell) {
          const matches = caseSensitive
            ? v === find
            : v.toLocaleLowerCase() === find.toLocaleLowerCase();
          return matches ? replace : null;
        }
        if (caseSensitive) {
          return v.includes(find) ? v.split(find).join(replace) : null;
        }
        const re = new RegExp(find.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi');
        return re.test(v) ? v.replace(re, replace) : null;
      }, op.columns);
      break;
    }

    case 'fillMissing': {
      result = mapCellwise((v) => (v === '' ? op.value : null), op.columns);
      break;
    }

    case 'replaceMissingInColumn': {
      result = mapCellwise((v) => (v === '' ? op.value : null), [op.column]);
      break;
    }

    case 'dropMissingRows': {
      const cols = targetColumns(dataset, op.columns);
      result = filterRows(
        (r) => cols.every((c) => (c.values[r] ?? '') !== ''),
        'preview.rowsRemoved',
      );
      break;
    }

    case 'fillMissingNumeric': {
      const cols = targetColumns(dataset, op.columns);
      const targetSet = new Set(cols.map((c) => c.name));
      const columns = dataset.columns.map((col) => {
        if (!targetSet.has(col.name)) return col;
        const nums = col.values
          .map((v) => (v === '' ? null : parseNumeric(v)))
          .filter((n): n is number => n !== null);
        let fill = '';
        if (op.strategy === 'zero') fill = '0';
        else if (op.strategy === 'value') fill = op.value ?? '';
        else if (nums.length > 0) {
          const sorted = [...nums].sort((a, b) => a - b);
          const mid = Math.floor(sorted.length / 2);
          const stat =
            op.strategy === 'median'
              ? sorted.length % 2 === 1
                ? sorted[mid]!
                : (sorted[mid - 1]! + sorted[mid]!) / 2
              : nums.reduce((a, b) => a + b, 0) / nums.length;
          fill = String(Math.round(stat * 1e6) / 1e6);
        }
        const values = col.values.slice();
        for (let r = 0; r < values.length; r++) {
          if (values[r] === '' && fill !== '') {
            values[r] = fill;
            changes.cellsChanged++;
            changes.rowChanged[r] = 1;
            if (changes.cellChanges.length < MAX_CELL_SAMPLES) {
              changes.cellChanges.push({ row: r, column: col.name, before: '', after: fill });
            }
          }
        }
        return { name: col.name, values };
      });
      result = { ...dataset, columns };
      break;
    }

    case 'standardizeDates': {
      result = mapCellwise((v) => {
        if (v === '') return null;
        const d = parseDateLoose(v);
        if (!d) return null;
        const next = fmtDate(d, op.outputFormat);
        return next === v ? null : next;
      }, op.columns);
      changes.warnings.push('preview.dateAmbiguityRule');
      break;
    }

    case 'validateEmail':
    case 'validateNumbers': {
      const isEmail = op.type === 'validateEmail';
      const valid = (v: string) => (isEmail ? isValidEmail(v) : isNumericValue(v));
      const cols = targetColumns(dataset, op.columns);
      if (op.action === 'dropInvalidRows') {
        result = filterRows(
          (r) =>
            cols.every((c) => {
              const v = c.values[r] ?? '';
              return v === '' || valid(v);
            }),
          'preview.rowsRemoved',
        );
      } else if (op.action === 'clearInvalid') {
        result = mapCellwise((v) => {
          if (v === '' || valid(v)) return null;
          return '';
        }, op.columns);
        changes.warnings.push('preview.clearedInvalid');
      } else {
        result = dataset;
        changes.warnings.push('preview.reportOnly');
      }
      break;
    }

    case 'convertColumn': {
      result = mapCellwise((v) => {
        if (v === '') return null;
        if (op.targetType === 'number') {
          const stripped = op.numberFormat === 'trim-commas' ? v.replace(/,/g, '') : v;
          return stripped !== v && isNumericValue(stripped) ? stripped : null;
        }
        if (op.targetType === 'date') {
          const d = parseDateLoose(v);
          return d ? fmtDate(d, op.dateFormat ?? 'iso') : null;
        }
        return null; // text conversion of text values is identity
      }, op.columns);
      changes.warnings.push('preview.invalidKeptUnchanged');
      break;
    }

    case 'renameColumn': {
      const taken = new Set(dataset.columns.filter((c) => c.name !== op.from).map((c) => c.name));
      const target = uniqueName(op.to, taken);
      if (target !== op.to) changes.warnings.push('preview.renameMadeUnique');
      changes.renamedColumns.push({ from: op.from, to: target });
      result = {
        ...dataset,
        columns: dataset.columns.map((c) => (c.name === op.from ? { ...c, name: target } : c)),
      };
      break;
    }

    case 'reorderColumns': {
      const byName = new Map(dataset.columns.map((c) => [c.name, c]));
      const ordered: Column[] = [];
      for (const name of op.order) {
        const c = byName.get(name);
        if (c) {
          ordered.push(c);
          byName.delete(name);
        }
      }
      for (const c of dataset.columns) {
        if (byName.has(c.name)) ordered.push(c);
      }
      result = { ...dataset, columns: ordered };
      break;
    }

    case 'splitColumn': {
      const src = dataset.columns.find((c) => c.name === op.column);
      if (!src) {
        result = dataset;
        changes.warnings.push('preview.columnNotFound');
        break;
      }
      const taken = new Set(dataset.columns.map((c) => c.name));
      const newNames = op.into.map((n) => {
        const u = uniqueName(n, taken);
        taken.add(u);
        return u;
      });
      const newCols: Column[] = newNames.map((name) => ({
        name,
        values: new Array<string>(dataset.rowCount).fill(''),
      }));
      for (let r = 0; r < dataset.rowCount; r++) {
        const parts = (src.values[r] ?? '').split(op.separator);
        for (let i = 0; i < newNames.length; i++) {
          let val = parts[i] ?? '';
          if (i === newNames.length - 1 && parts.length > newNames.length) {
            val = parts.slice(i).join(op.separator);
          }
          newCols[i]!.values[r] = val;
        }
      }
      changes.addedColumns.push(...newNames);
      const insertAt = dataset.columns.findIndex((c) => c.name === op.column) + 1;
      const columns = [...dataset.columns];
      columns.splice(insertAt, 0, ...newCols);
      result = { ...dataset, columns };
      break;
    }

    case 'mergeColumns': {
      const present = op.columns.filter((n) => dataset.columns.some((c) => c.name === n));
      const cols = present
        .map((n) => dataset.columns.find((c) => c.name === n))
        .filter((c): c is Column => Boolean(c));
      if (cols.length === 0) {
        result = dataset;
        changes.warnings.push('preview.columnNotFound');
        break;
      }
      const taken = new Set(dataset.columns.map((c) => c.name));
      const name = uniqueName(op.into, taken);
      const values = new Array<string>(dataset.rowCount).fill('');
      for (let r = 0; r < dataset.rowCount; r++) {
        const parts = cols.map((c) => c.values[r] ?? '').filter((v) => v !== '');
        values[r] = parts.join(op.separator);
      }
      const firstIndex = dataset.columns.findIndex((c) => c.name === present[0]);
      let columns: Column[];
      if (op.keepOriginal) {
        columns = [...dataset.columns];
        columns.splice(firstIndex + 1, 0, { name, values });
      } else {
        const keepSet = new Set(present);
        // insert position = number of surviving columns before the first merged one
        let insertAt = 0;
        for (let i = 0; i < firstIndex; i++) {
          if (!keepSet.has(dataset.columns[i]!.name)) insertAt++;
        }
        columns = dataset.columns.filter((c) => !keepSet.has(c.name));
        columns.splice(insertAt, 0, { name, values });
        changes.removedColumns.push(...cols.map((c) => c.name));
      }
      changes.addedColumns.push(name);
      result = { ...dataset, columns };
      break;
    }

    case 'removeColumns': {
      const drop = new Set(op.columns);
      const removed = dataset.columns.filter((c) => drop.has(c.name));
      if (removed.length > 0) {
        changes.removedColumns.push(...removed.map((c) => c.name));
        changes.dataLossKeys.push('preview.columnsRemoved');
      }
      result = { ...dataset, columns: dataset.columns.filter((c) => !drop.has(c.name)) };
      break;
    }

    case 'selectColumns': {
      const keep = op.columns
        .map((n) => dataset.columns.find((c) => c.name === n))
        .filter((c): c is Column => Boolean(c));
      const dropped = dataset.columns.filter((c) => !keep.includes(c));
      if (dropped.length > 0) {
        changes.removedColumns.push(...dropped.map((c) => c.name));
        changes.dataLossKeys.push('preview.columnsRemoved');
      }
      result = { ...dataset, columns: keep };
      break;
    }

    case 'removeRowsByValue': {
      const col = dataset.columns.find((c) => c.name === op.column);
      if (!col) {
        result = dataset;
        changes.warnings.push('preview.columnNotFound');
        break;
      }
      const cs = op.caseSensitive ?? true;
      const target = cs ? op.value : op.value.toLocaleLowerCase();
      result = filterRows(
        (r) => {
          const v = col.values[r] ?? '';
          return (cs ? v : v.toLocaleLowerCase()) !== target;
        },
        'preview.rowsRemoved',
      );
      break;
    }
  }

  const stats = statOf(before, result, changes.cellsChanged);
  return { dataset: result, stats, changes };
}

export function applyOp(dataset: Dataset, op: CleaningOp): { dataset: Dataset; stats: OpStats } {
  const r = applyOpDetailed(dataset, op);
  return { dataset: r.dataset, stats: r.stats };
}

export function applyOps(
  dataset: Dataset,
  ops: CleaningOp[],
): { dataset: Dataset; stats: OpStats } {
  let current = dataset;
  const totals: OpStats = {
    rowsBefore: dataset.rowCount,
    rowsAfter: dataset.rowCount,
    colsBefore: dataset.columns.length,
    colsAfter: dataset.columns.length,
    cellsChanged: 0,
  };
  for (const op of ops) {
    const r = applyOp(current, op);
    current = r.dataset;
    totals.cellsChanged += r.stats.cellsChanged;
  }
  totals.rowsAfter = current.rowCount;
  totals.colsAfter = current.columns.length;
  return { dataset: current, stats: totals };
}

export function previewOp(dataset: Dataset, op: CleaningOp): OpPreview {
  const r = applyOpDetailed(dataset, op);
  const affectedRowsSet = new Set<number>();
  for (const c of r.changes.cellChanges) affectedRowsSet.add(c.row);
  // rows beyond the sample cap still count via the per-row flags
  let flagged = 0;
  for (let i = 0; i < r.changes.rowChanged.length; i++) {
    if (r.changes.rowChanged[i]) {
      flagged++;
      if (affectedRowsSet.size < PREVIEW_SAMPLE_CAP * 4) affectedRowsSet.add(i);
    }
  }
  const cellAffected = Math.max(flagged, affectedRowsSet.size);
  const affectedRows = Math.min(dataset.rowCount, cellAffected + r.changes.removedCount);

  const removedForLoss =
    r.changes.removedCount > 0
      ? [`preview.rowsRemoved:${r.changes.removedCount}`]
      : [];
  const colsForLoss =
    r.changes.removedColumns.length > 0
      ? [`preview.columnsRemoved:${r.changes.removedColumns.length}`]
      : [];

  return {
    op,
    affectedRows,
    unchangedRows: Math.max(0, dataset.rowCount - affectedRows),
    affectedColumns: [
      ...new Set([
        ...r.changes.cellChanges.map((c) => c.column),
        ...r.changes.addedColumns,
        ...r.changes.removedColumns,
        ...r.changes.renamedColumns.map((rc) => rc.to),
      ]),
    ],
    samples: r.changes.cellChanges.slice(0, PREVIEW_SAMPLE_CAP),
    warnings: r.changes.warnings,
    possibleDataLoss: [...removedForLoss, ...colsForLoss],
  };
}

/** i18n label key for an operation (used by history and the recipe UI). */
export function opLabelKey(op: CleaningOp): string {
  return `ops.${op.type}`;
}

/** Human summary params for an operation (used by history labels). */
export function opLabelParams(op: CleaningOp): Record<string, string | number> {
  switch (op.type) {
    case 'changeCase':
      return { mode: op.mode };
    case 'findReplace':
      return { find: op.find, replace: op.replace };
    case 'renameColumn':
      return { from: op.from, to: op.to };
    case 'splitColumn':
      return { column: op.column };
    case 'mergeColumns':
      return { columns: op.columns.join(', '), into: op.into };
    default:
      return {};
  }
}

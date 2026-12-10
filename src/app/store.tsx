import React, { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef } from 'react';
import { HistoryManager } from '../lib/history';
import { createEngine, type Engine } from '../lib/engine';
import { applyOpDetailed, opLabelKey, opLabelParams } from '../lib/cleanOps';
import type {
  AppSettings,
  CleaningOp,
  Dataset,
  QualityReportData,
} from '../types';

export type ViewId =
  | 'import'
  | 'preview'
  | 'quality'
  | 'clean'
  | 'history'
  | 'export'
  | 'reports'
  | 'settings'
  | 'help';

export interface Toast {
  id: number;
  messageKey: string;
  params?: Record<string, string | number>;
  kind: 'info' | 'error';
}

interface State {
  view: ViewId;
  dataset: Dataset | null;
  history: HistoryManager | null;
  quality: QualityReportData | null;
  busy: boolean;
  toasts: Toast[];
  settings: AppSettings;
  importWarnings: string[];
}

type Action =
  | { type: 'setView'; view: ViewId }
  | { type: 'setDataset'; dataset: Dataset; warnings: string[] }
  | { type: 'setQuality'; quality: QualityReportData }
  | { type: 'setHistory'; history: HistoryManager }
  | { type: 'setBusy'; busy: boolean }
  | { type: 'toast'; toast: Toast }
  | { type: 'dismissToast'; id: number }
  | { type: 'setSettings'; settings: Partial<AppSettings> }
  | { type: 'clearData' };

const SETTINGS_KEY = 'tabula.settings.v1';

export function loadSettings(): AppSettings {
  const base: AppSettings = {
    theme: 'system',
    language: 'en',
    safeFormulasDefault: true,
  };
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return base;
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    return {
      theme: parsed.theme === 'light' || parsed.theme === 'dark' || parsed.theme === 'system' ? parsed.theme : base.theme,
      language:
        parsed.language && ['en', 'ur', 'ar', 'es', 'fr', 'de'].includes(parsed.language)
          ? parsed.language
          : base.language,
      safeFormulasDefault: typeof parsed.safeFormulasDefault === 'boolean' ? parsed.safeFormulasDefault : true,
    };
  } catch {
    return base;
  }
}

function saveSettings(settings: AppSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    /* storage may be full or blocked; settings stay in memory */
  }
}

function reducer(state: State, action: Action): State {
  switch (action.type) {
    case 'setView':
      return { ...state, view: action.view };
    case 'setDataset':
      return { ...state, dataset: action.dataset, importWarnings: action.warnings };
    case 'setQuality':
      return { ...state, quality: action.quality };
    case 'setHistory':
      return { ...state, history: action.history };
    case 'setBusy':
      return { ...state, busy: action.busy };
    case 'toast':
      return { ...state, toasts: [...state.toasts, action.toast] };
    case 'dismissToast':
      return { ...state, toasts: state.toasts.filter((t) => t.id !== action.id) };
    case 'setSettings': {
      const settings = { ...state.settings, ...action.settings };
      saveSettings(settings);
      return { ...state, settings };
    }
    case 'clearData':
      try {
        localStorage.removeItem(SETTINGS_KEY);
        localStorage.removeItem('tabula.recipes.v1');
      } catch {
        /* ignore */
      }
      return {
        ...state,
        view: 'import',
        dataset: null,
        history: null,
        quality: null,
        importWarnings: [],
      };
    default:
      return state;
  }
}

export interface StoreValue {
  state: State;
  engine: Engine;
  setView(view: ViewId): void;
  setSettings(settings: Partial<AppSettings>): void;
  toast(messageKey: string, kind?: 'info' | 'error', params?: Record<string, string | number>): void;
  dismissToast(id: number): void;
  loadDataset(dataset: Dataset, warnings: string[]): Promise<void>;
  runOp(op: CleaningOp): Promise<void>;
  undo(): Promise<void>;
  redo(): Promise<void>;
  reset(): Promise<void>;
  refreshQuality(): Promise<void>;
  clearData(): void;
}

const StoreContext = createContext<StoreValue | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [state, dispatch] = useReducer(reducer, undefined, (): State => ({
    view: 'import',
    dataset: null,
    history: null,
    quality: null,
    busy: false,
    toasts: [],
    settings: loadSettings(),
    importWarnings: [],
  }));

  const engineRef = useRef<Engine | null>(null);
  if (!engineRef.current) engineRef.current = createEngine();
  const engine = engineRef.current;

  useEffect(() => () => engine.dispose(), [engine]);

  const toastId = useRef(1);

  const toast = useCallback((messageKey: string, kind: 'info' | 'error' = 'info', params?: Record<string, string | number>) => {
    const id = toastId.current++;
    dispatch({ type: 'toast', toast: { id, messageKey, kind, params } });
    window.setTimeout(() => dispatch({ type: 'dismissToast', id }), 5000);
  }, []);

  const dismissToast = useCallback((id: number) => dispatch({ type: 'dismissToast', id }), []);

  const refreshQuality = useCallback(
    async (dataset: Dataset | null) => {
      if (!dataset) return;
      const report = await engine.profile(dataset);
      dispatch({ type: 'setQuality', quality: report });
    },
    [engine],
  );

  const loadDataset = useCallback(
    async (dataset: Dataset, warnings: string[]) => {
      dispatch({ type: 'setDataset', dataset, warnings });
      const history = new HistoryManager(dataset);
      dispatch({ type: 'setHistory', history });
      dispatch({ type: 'setBusy', busy: true });
      try {
        await refreshQuality(dataset);
        dispatch({ type: 'setView', view: 'quality' });
      } finally {
        dispatch({ type: 'setBusy', busy: false });
      }
    },
    [refreshQuality],
  );

  const runOp = useCallback(
    async (op: CleaningOp) => {
      const history = state.history;
      const dataset = state.dataset;
      if (!history || !dataset) return;
      dispatch({ type: 'setBusy', busy: true });
      try {
        // HistoryManager applies the op with copy-on-write columns and records
        // the step; profiling runs on the worker engine.
        const result = history.apply(op);
        dispatch({ type: 'setHistory', history });
        dispatch({ type: 'setDataset', dataset: result.dataset, warnings: state.importWarnings });
        await refreshQuality(result.dataset);
        toast('toast.cleaned');
      } finally {
        dispatch({ type: 'setBusy', busy: false });
      }
    },
    [state.history, state.dataset, state.importWarnings, refreshQuality, toast],
  );

  const undo = useCallback(async () => {
    const history = state.history;
    if (!history || !history.canUndo()) return;
    const dataset = history.undo();
    dispatch({ type: 'setHistory', history });
    dispatch({ type: 'setDataset', dataset, warnings: state.importWarnings });
    await refreshQuality(dataset);
  }, [state.history, state.importWarnings, refreshQuality]);

  const redo = useCallback(async () => {
    const history = state.history;
    if (!history || !history.canRedo()) return;
    const dataset = history.redo();
    dispatch({ type: 'setHistory', history });
    dispatch({ type: 'setDataset', dataset, warnings: state.importWarnings });
    await refreshQuality(dataset);
  }, [state.history, state.importWarnings, refreshQuality]);

  const reset = useCallback(async () => {
    const history = state.history;
    if (!history) return;
    const dataset = history.reset();
    dispatch({ type: 'setHistory', history });
    dispatch({ type: 'setDataset', dataset, warnings: state.importWarnings });
    await refreshQuality(dataset);
  }, [state.history, state.importWarnings, refreshQuality]);

  const setView = useCallback((view: ViewId) => dispatch({ type: 'setView', view }), []);
  const setSettings = useCallback((settings: Partial<AppSettings>) => dispatch({ type: 'setSettings', settings }), []);
  const clearData = useCallback(() => dispatch({ type: 'clearData' }), []);

  const value = useMemo<StoreValue>(
    () => ({
      state,
      engine,
      setView,
      setSettings,
      toast,
      dismissToast,
      loadDataset,
      runOp,
      undo,
      redo,
      reset,
      refreshQuality: () => refreshQuality(state.dataset),
      clearData,
    }),
    [state, engine, setView, setSettings, toast, dismissToast, loadDataset, runOp, undo, redo, reset, refreshQuality, clearData],
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): StoreValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore outside provider');
  return ctx;
}

/** Apply a local preview without touching the store (used by the clean preview). */
export function previewLocally(dataset: Dataset, op: CleaningOp) {
  return applyOpDetailed(dataset, op);
}

export { opLabelKey, opLabelParams };

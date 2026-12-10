import React, { useEffect } from 'react';
import { StoreProvider, useStore, type ViewId } from './store';
import { I18nProvider, useI18n } from '../i18n/provider';
import { Button } from '../components/ui';
import {
  IconActivity,
  IconClock,
  IconDownload,
  IconFileText,
  IconGlobe,
  IconHelp,
  IconMoon,
  IconSettings,
  IconSun,
  IconTable,
  IconTool,
  IconUpload,
  IconX,
} from '../components/Icon';
import { ImportScreen } from '../features/import/ImportScreen';
import { DataPreview } from '../features/preview/DataPreview';
import { QualityScreen } from '../features/profiling/QualityScreen';
import { CleaningScreen } from '../features/cleaning/CleaningScreen';
import { HistoryScreen } from '../features/history/HistoryScreen';
import { ExportScreen } from '../features/export/ExportScreen';
import { ReportsScreen } from '../features/reports/ReportsScreen';
import { SettingsScreen } from '../features/settings/SettingsScreen';
import { HelpScreen } from '../features/help/HelpScreen';

const NAV: Array<{ id: ViewId; labelKey: string; icon: React.ReactNode; needsData: boolean }> = [
  { id: 'import', labelKey: 'nav.import', icon: <IconUpload />, needsData: false },
  { id: 'preview', labelKey: 'nav.preview', icon: <IconTable />, needsData: true },
  { id: 'quality', labelKey: 'nav.quality', icon: <IconActivity />, needsData: true },
  { id: 'clean', labelKey: 'nav.clean', icon: <IconTool />, needsData: true },
  { id: 'history', labelKey: 'nav.history', icon: <IconClock />, needsData: true },
  { id: 'export', labelKey: 'nav.export', icon: <IconDownload />, needsData: true },
  { id: 'reports', labelKey: 'nav.reports', icon: <IconFileText />, needsData: true },
  { id: 'settings', labelKey: 'nav.settings', icon: <IconSettings />, needsData: false },
  { id: 'help', labelKey: 'nav.help', icon: <IconHelp />, needsData: false },
];

function ThemeEffects() {
  const { state } = useStore();
  const { dir, language } = useI18n();

  useEffect(() => {
    const root = document.documentElement;
    root.lang = language;
    root.dir = dir;
  }, [language, dir]);

  useEffect(() => {
    const root = document.documentElement;
    const apply = () => {
      const theme = state.settings.theme;
      const resolved =
        theme === 'system'
          ? window.matchMedia('(prefers-color-scheme: dark)').matches
            ? 'dark'
            : 'light'
          : theme;
      root.setAttribute('data-theme', resolved);
    };
    apply();
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, [state.settings.theme]);

  // keep a11y announcement of language changes
  useEffect(() => {
    document.title = 'Tabula';
  }, [language]);

  return null;
}

function Shell() {
  const { state, setView, setSettings, undo, redo } = useStore();
  const { t, languages, language } = useI18n();
  const hasData = Boolean(state.dataset);

  // Keyboard shortcuts (documented in Help): Ctrl/Cmd+Z undo, Ctrl/Cmd+Shift+Z redo.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const mod = e.ctrlKey || e.metaKey;
      if (!mod) return;
      const target = e.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
      if (e.key === 'z' && !e.shiftKey) {
        e.preventDefault();
        void undo();
      } else if ((e.key === 'z' && e.shiftKey) || e.key === 'y') {
        e.preventDefault();
        void redo();
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [undo, redo]);

  return (
    <div className="app-shell">
      <ThemeEffects />
      <a className="skip-link" href="#main">
        {t('nav.skipToContent')}
      </a>
      <header className="app-header">
        <span className="app-brand">
          <IconTable />
          {t('app.name')}
        </span>
        <span className="app-header-spacer" />
        <label className="visually-hidden" htmlFor="lang-select">
          {t('a11y.languageSelect')}
        </label>
        <IconGlobe />
        <select
          id="lang-select"
          value={language}
          onChange={(e) => setSettings({ language: e.target.value as typeof language })}
          style={{ width: 'auto', minInlineSize: 120 }}
        >
          {Object.values(languages).map((l) => (
            <option key={l.code} value={l.code}>
              {l.label}
            </option>
          ))}
        </select>
        <Button
          variant="ghost"
          size="sm"
          aria-label={t('a11y.themeToggle')}
          icon={state.settings.theme === 'dark' ? <IconMoon /> : <IconSun />}
          onClick={() =>
            setSettings({
              theme: state.settings.theme === 'dark' ? 'light' : state.settings.theme === 'light' ? 'system' : 'dark',
            })
          }
        >
          {state.settings.theme === 'dark'
            ? t('settings.theme.dark')
            : state.settings.theme === 'light'
              ? t('settings.theme.light')
              : t('settings.theme.system')}
        </Button>
      </header>

      <div className="app-body">
        <nav className="tool-rail" aria-label={t('a11y.mainNav')}>
          {NAV.map((item) => {
            const disabled = item.needsData && !hasData;
            return (
              <button
                key={item.id}
                type="button"
                disabled={disabled}
                aria-current={state.view === item.id ? 'page' : undefined}
                onClick={() => setView(item.id)}
              >
                {item.icon}
                {t(item.labelKey)}
              </button>
            );
          })}
        </nav>

        <main className="app-main" id="main">
          {state.view === 'import' ? <ImportScreen /> : null}
          {state.view === 'preview' ? <DataPreview /> : null}
          {state.view === 'quality' ? <QualityScreen /> : null}
          {state.view === 'clean' ? <CleaningScreen /> : null}
          {state.view === 'history' ? <HistoryScreen /> : null}
          {state.view === 'export' ? <ExportScreen /> : null}
          {state.view === 'reports' ? <ReportsScreen /> : null}
          {state.view === 'settings' ? <SettingsScreen /> : null}
          {state.view === 'help' ? <HelpScreen /> : null}
        </main>
      </div>

      <footer className="app-status">
        <span>
          {state.dataset
            ? `${t('common.rows')}: ${state.dataset.rowCount}, ${t('common.columns')}: ${state.dataset.columns.length}`
            : t('app.tagline')}
        </span>
        <span>{t('welcome.privacyNote')}</span>
      </footer>

      <Toaster />
    </div>
  );
}

function Toaster() {
  const { state, dismissToast } = useStore();
  const { t } = useI18n();
  return (
    <div className="toast-region" role="status" aria-live="polite" aria-label={t('a11y.status')}>
      {state.toasts.map((toast) => (
        <div key={toast.id} className={`toast${toast.kind === 'error' ? ' toast-error' : ''}`}>
          <span>{t(toast.messageKey, toast.params)}</span>
          <Button variant="ghost" size="sm" aria-label={t('common.dismiss')} onClick={() => dismissToast(toast.id)}>
            <IconX />
          </Button>
        </div>
      ))}
    </div>
  );
}

export function App() {
  return (
    <StoreProvider>
      <LocalizedApp />
    </StoreProvider>
  );
}

function LocalizedApp() {
  const { state } = useStore();
  return (
    <I18nProvider language={state.settings.language}>
      <Shell />
    </I18nProvider>
  );
}

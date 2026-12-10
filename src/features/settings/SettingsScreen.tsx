import { useStore } from '../../app/store';
import { useI18n } from '../../i18n/provider';
import { Button, Field } from '../../components/ui';
import { IconTrash } from '../../components/Icon';

export function SettingsScreen() {
  const { state, setSettings, clearData, toast } = useStore();
  const { t, languages, language } = useI18n();

  return (
    <>
      <h1>{t('settings.title')}</h1>
      <div className="panel" style={{ maxWidth: 640 }}>
        <Field label={t('settings.language')} htmlFor="set-lang">
          <select
            id="set-lang"
            value={language}
            onChange={(e) => setSettings({ language: e.target.value as typeof language })}
          >
            {Object.values(languages).map((l) => (
              <option key={l.code} value={l.code}>
                {l.label}
              </option>
            ))}
          </select>
        </Field>

        <Field label={t('settings.theme')} htmlFor="set-theme">
          <select
            id="set-theme"
            value={state.settings.theme}
            onChange={(e) => setSettings({ theme: e.target.value as typeof state.settings.theme })}
          >
            <option value="system">{t('settings.theme.system')}</option>
            <option value="light">{t('settings.theme.light')}</option>
            <option value="dark">{t('settings.theme.dark')}</option>
          </select>
        </Field>

        <div className="check-row">
          <input
            id="set-safe"
            type="checkbox"
            checked={state.settings.safeFormulasDefault}
            onChange={(e) => setSettings({ safeFormulasDefault: e.target.checked })}
          />
          <label htmlFor="set-safe">{t('settings.safeDefault')}</label>
        </div>

        <hr />
        <p>{t('settings.storageInfo')}</p>
        <Button
          variant="destructive"
          icon={<IconTrash />}
          onClick={() => {
            if (window.confirm(t('settings.clearDataConfirm'))) {
              clearData();
              toast('toast.dataCleared');
            }
          }}
        >
          {t('settings.clearData')}
        </Button>
        <p className="hint">{t('settings.clearDataHelp')}</p>
      </div>
    </>
  );
}

import { useI18n } from '../../i18n/provider';

export function HelpScreen() {
  const { t } = useI18n();
  return (
    <>
      <h1>{t('help.title')}</h1>
      <div className="panel" style={{ maxWidth: 760 }}>
        <h2>{t('help.gettingStarted')}</h2>
        <ol>
          <li>{t('help.step1')}</li>
          <li>{t('help.step2')}</li>
          <li>{t('help.step3')}</li>
          <li>{t('help.step4')}</li>
          <li>{t('help.step5')}</li>
        </ol>

        <h2>{t('help.privacy')}</h2>
        <p>{t('help.privacyText')}</p>

        <h2>{t('help.formats')}</h2>
        <p>{t('help.formatsText')}</p>

        <h2>{t('help.limits')}</h2>
        <p>{t('help.limitsText')}</p>

        <h2>{t('help.shortcuts')}</h2>
        <ul>
          <li>
            <kbd>Ctrl</kbd> + <kbd>Z</kbd>: {t('common.undo')}
          </li>
          <li>
            <kbd>Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>Z</kbd>: {t('common.redo')}
          </li>
          <li>
            <kbd>Esc</kbd>: {t('common.close')}
          </li>
        </ul>

        <h2>{t('help.about')}</h2>
        <p>
          Tabula 1.0.0. {t('app.description')}
        </p>
      </div>
    </>
  );
}

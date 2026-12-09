import { Globe } from 'lucide-react';
import { localeNames, locales, useI18n } from '../../services/i18n';

export const LanguageSelector = () => {
  const { locale, setLocale, t } = useI18n();

  return (
    <label className="flex items-center gap-1.5 px-2 rounded-lg bg-transparent text-[var(--rc-text-muted)]">
      <Globe className="w-3.5 h-3.5 shrink-0 text-[var(--rc-gold)]" />
      <span className="sr-only">{t('language')}</span>
      <select
        aria-label={t('language')}
        value={locale}
        onChange={(event) => setLocale(event.target.value as typeof locale)}
        className="max-w-[100px] sm:max-w-[130px] bg-transparent py-1.5 pr-1 text-xs font-semibold text-[var(--rc-text)] focus:outline-none"
      >
        {locales.map((code) => (
          <option key={code} value={code} className="bg-[#1a1008] text-[var(--rc-ivory)]">
            {localeNames[code]}
          </option>
        ))}
      </select>
    </label>
  );
};

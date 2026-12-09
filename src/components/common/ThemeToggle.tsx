import React, { useEffect, useState } from 'react';
import { Monitor, Moon, Sun } from 'lucide-react';
import { ThemePreference, ThemeService } from '../../services/themeService';
import { useI18n } from '../../services/i18n';

interface ThemeToggleProps {
  className?: string;
  showLabel?: boolean;
}

export const ThemeToggle: React.FC<ThemeToggleProps> = ({ className = '', showLabel = false }) => {
  const { t } = useI18n();
  const [preference, setPreference] = useState<ThemePreference>(() => ThemeService.getPreference());

  useEffect(() => {
    ThemeService.init();
  }, []);

  const handleClick = () => {
    const next = ThemeService.cyclePreference();
    setPreference(next);
  };

  const Icon = preference === 'light' ? Sun : preference === 'dark' ? Moon : Monitor;

  return (
    <button
      type="button"
      onClick={handleClick}
      className={`p-1.5 rounded-lg bg-transparent hover:opacity-90 text-[var(--rc-text-muted)] hover:text-[var(--rc-ivory)] transition-all ${className}`}
      title={t('themeChange')}
    >
      <div className="flex items-center gap-1.5">
        <Icon className="w-3.5 h-3.5 text-[var(--rc-gold)]" />
        {showLabel && <span className="text-xs font-semibold hidden md:inline">{t('theme')}</span>}
      </div>
    </button>
  );
};

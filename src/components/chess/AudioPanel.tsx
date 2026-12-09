import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { SlidersHorizontal } from 'lucide-react';
import { sound } from '../../services/soundService';
import { useI18n } from '../../services/i18n';

function Slider({
  label,
  value,
  onChange
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
}) {
  return (
    <label className="block">
      <span className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--rc-ivory)]/80">
        {label}
        <span className="font-mono text-[var(--rc-gold)]">{Math.round(value * 100)}</span>
      </span>
      <input
        type="range"
        min={0}
        max={1}
        step={0.01}
        value={value}
        aria-label={label}
        onChange={(e) => onChange(Number(e.target.value))}
        className="mt-1 w-full accent-[var(--rc-gold)]"
      />
    </label>
  );
}

/** Sliders de efeitos, ambiente e música. O mudo continua no botão ao lado. */
export function AudioMixerButton({ className }: { className: string }) {
  const { t } = useI18n();
  const prefs = useSyncExternalStore(
    (listener) => sound.subscribe(listener),
    () => sound.getSnapshot(),
    () => sound.getSnapshot()
  );
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    window.addEventListener('pointerdown', close);
    return () => window.removeEventListener('pointerdown', close);
  }, [open]);

  return (
    <div ref={root} className="relative">
      <button
        type="button"
        className={className}
        aria-expanded={open}
        aria-label={t('audioPanel')}
        title={t('audioPanel')}
        onClick={() => setOpen((v) => !v)}
      >
        <SlidersHorizontal className="w-3.5 h-3.5 text-[var(--rc-gold)]" />
      </button>
      {open && (
        <div className="absolute bottom-full right-0 z-40 mb-2 w-52 rounded-lg border border-[var(--rc-border)] bg-[#1a110c]/95 p-3 shadow-xl">
          <p className="mb-2 font-display text-[10px] tracking-[0.14em] uppercase text-[var(--rc-gold)]">
            {t('audioPanel')}
          </p>
          <div className="space-y-2">
            <Slider label={t('audioSfx')} value={prefs.sfx} onChange={(v) => sound.setSfx(v)} />
            <Slider label={t('audioAmbient')} value={prefs.ambient} onChange={(v) => sound.setAmbient(v)} />
            <Slider label={t('audioMusic')} value={prefs.music} onChange={(v) => sound.setMusic(v)} />
          </div>
        </div>
      )}
    </div>
  );
}

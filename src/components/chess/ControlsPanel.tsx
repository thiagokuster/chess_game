import React, { useState } from 'react';
import {
  RotateCcw,
  Flag,
  Handshake,
  FlipHorizontal,
  Volume2,
  VolumeX,
  ArrowLeft,
  Rotate3D,
  Focus,
  ArrowDownToLine,
  LocateFixed
} from 'lucide-react';
import { useI18n } from '../../services/i18n';
import { AudioMixerButton } from './AudioPanel';

interface ControlsPanelProps {
  onTakeback: () => void;
  onDraw: () => void;
  onResign: () => void;
  onFlipBoard: () => void;
  onLeave: () => void;
  soundEnabled: boolean;
  onToggleSound: () => void;
  gameStatus: 'waiting' | 'playing' | 'finished';
  isTurn?: boolean;
  orbitMode?: boolean;
  onToggleOrbit?: () => void;
  onResetCamera?: () => void;
  onTopCamera?: () => void;
  onFocusCamera?: () => void;
  show3dControls?: boolean;
}

const btn =
  'group/tip relative flex items-center gap-1 px-2 sm:px-2.5 py-1.5 text-[11px] font-semibold rounded-md border border-[var(--rc-border)] bg-black/25 hover:bg-[var(--rc-bronze)]/20 text-[var(--rc-ivory)]/90 transition-all active:scale-95 disabled:opacity-35 disabled:hover:bg-black/25';

function Tip({ label }: { label: string }) {
  return (
    <span className="rc-tip" role="tooltip">
      {label}
    </span>
  );
}

export const ControlsPanel: React.FC<ControlsPanelProps> = ({
  onTakeback,
  onDraw,
  onResign,
  onFlipBoard,
  onLeave,
  soundEnabled,
  onToggleSound,
  gameStatus,
  orbitMode = false,
  onToggleOrbit,
  onResetCamera,
  onTopCamera,
  onFocusCamera,
  show3dControls = false
}) => {
  const { t } = useI18n();
  const [showResignConfirm, setShowResignConfirm] = useState(false);
  const isPlaying = gameStatus === 'playing';
  const soundLabel = `${t('soundEffects')}: ${soundEnabled ? t('soundOn') : t('soundOff')}`;

  return (
    <div className="rc-hud-panel flex flex-wrap items-center justify-between gap-1.5 p-1.5 sm:p-2 rounded-lg">
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={onTakeback}
          disabled={!isPlaying}
          className={btn}
          title={t('undoTitle')}
          aria-label={t('undoTitle')}
        >
          <RotateCcw className="w-3.5 h-3.5 text-[var(--rc-gold)]" />
          <span className="hidden sm:inline">{t('undoMove')}</span>
          <Tip label={t('undoTitle')} />
        </button>
        <button
          type="button"
          onClick={onDraw}
          disabled={!isPlaying}
          className={btn}
          title={t('offerDrawTitle')}
          aria-label={t('offerDrawTitle')}
        >
          <Handshake className="w-3.5 h-3.5 text-[var(--rc-gold)]" />
          <span className="hidden sm:inline">{t('draw')}</span>
          <Tip label={t('offerDrawTitle')} />
        </button>
        {showResignConfirm ? (
          <div className="flex items-center gap-1">
            <button
              onClick={() => {
                onResign();
                setShowResignConfirm(false);
              }}
              className="px-3 py-2 bg-rose-700/80 hover:bg-rose-600 text-white text-xs font-bold rounded-lg"
            >
              {t('confirm')}
            </button>
            <button
              onClick={() => setShowResignConfirm(false)}
              className="px-2.5 py-2 bg-black/40 text-[var(--rc-ivory)] text-xs rounded-lg border border-[var(--rc-border)]"
            >
              {t('cancel')}
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setShowResignConfirm(true)}
            disabled={!isPlaying}
            className={`${btn} text-rose-300 border-rose-500/30`}
            title={t('resignTitle')}
            aria-label={t('resignTitle')}
          >
            <Flag className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{t('resign')}</span>
            <Tip label={t('resignTitle')} />
          </button>
        )}
      </div>

      <div className="flex items-center gap-1.5">
        {show3dControls && onToggleOrbit && (
          <button
            type="button"
            onClick={onToggleOrbit}
            className={`${btn} ${orbitMode ? 'bg-[var(--rc-bronze)]/40 border-[var(--rc-gold)]/50' : ''}`}
            title={t('orbitMode')}
            aria-label={t('orbitMode')}
          >
            <Rotate3D className="w-3.5 h-3.5" />
            <Tip label={t('orbitMode')} />
          </button>
        )}
        {show3dControls && onResetCamera && (
          <button type="button" onClick={onResetCamera} className={btn} title={t('resetCamera')} aria-label={t('resetCamera')}>
            <Focus className="w-3.5 h-3.5" />
            <Tip label={t('resetCamera')} />
          </button>
        )}
        {show3dControls && onTopCamera && (
          <button type="button" onClick={onTopCamera} className={btn} title={t('topView')} aria-label={t('topView')}>
            <ArrowDownToLine className="w-3.5 h-3.5" />
            <Tip label={t('topView')} />
          </button>
        )}
        {show3dControls && onFocusCamera && (
          <button type="button" onClick={onFocusCamera} className={btn} title={t('boardFocus')} aria-label={t('boardFocus')}>
            <LocateFixed className="w-3.5 h-3.5" />
            <Tip label={t('boardFocus')} />
          </button>
        )}
        <button type="button" onClick={onFlipBoard} className={btn} title={t('flipBoard')} aria-label={t('flipBoard')}>
          <FlipHorizontal className="w-3.5 h-3.5" />
          <Tip label={t('flipBoard')} />
        </button>
        <button type="button" onClick={onToggleSound} className={btn} title={soundLabel} aria-label={soundLabel}>
          {soundEnabled ? (
            <Volume2 className="w-3.5 h-3.5 text-emerald-400" />
          ) : (
            <VolumeX className="w-3.5 h-3.5 text-[var(--rc-text-muted)]" />
          )}
          <Tip label={soundLabel} />
        </button>
        <AudioMixerButton className={btn} />
        <button type="button" onClick={onLeave} className={btn} title={t('backToLobby')} aria-label={t('backToLobby')}>
          <ArrowLeft className="w-3.5 h-3.5" />
          <span className="hidden md:inline">{t('lobby')}</span>
          <Tip label={t('backToLobby')} />
        </button>
      </div>
    </div>
  );
};

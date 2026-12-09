import React from 'react';
import { Player } from '../../types/chess';
import { Wifi, WifiOff } from 'lucide-react';
import { AvatarDisplay } from '../common/AvatarDisplay';
import { useI18n } from '../../services/i18n';

interface PlayerCardProps {
  player: Player | null;
  color: 'w' | 'b';
  roleLabel: string;
  isTurn: boolean;
  timerSeconds: number;
  timeControlMinutes: number;
  scoreAdvantage: number;
  capturedPiecesComponent?: React.ReactNode;
}

export const PlayerCard: React.FC<PlayerCardProps> = ({
  player,
  color,
  roleLabel,
  isTurn,
  timerSeconds,
  timeControlMinutes,
  capturedPiecesComponent
}) => {
  const { t } = useI18n();
  const isWhite = color === 'w';
  const isChessEngine = player?.id.startsWith('bot_engine_') ?? false;

  const formatTime = (secs: number) => {
    if (secs <= 0) return '00:00';
    const m = Math.floor(secs / 60);
    const s = Math.floor(secs % 60);
    const tenths = Math.floor((secs % 1) * 10);
    if (m === 0 && s < 10 && timeControlMinutes > 0) {
      return `0${s}.${tenths}s`;
    }
    return `${m < 10 ? '0' : ''}${m}:${s < 10 ? '0' : ''}${s}`;
  };

  const isLowTime = timerSeconds < 20 && timerSeconds > 0 && timeControlMinutes > 0;

  return (
    <div
      className={`rc-hud-panel flex items-center justify-between gap-2 p-2 rounded-lg transition-all duration-300 ${
        isTurn ? 'border-[var(--rc-gold)]/45' : ''
      }`}
    >
      <div className="flex items-center gap-2 min-w-0">
        <div className="relative shrink-0 scale-90 origin-left">
          <div className={isTurn ? 'ring-1 ring-[var(--rc-gold)]/45 rounded-lg' : ''}>
            {player ? (
              <AvatarDisplay avatar={player.avatar} avatarImage={player.avatarImage} />
            ) : (
              <AvatarDisplay avatar="pawn" avatarImage={null} className="w-10 h-10 rounded-lg opacity-40" />
            )}
          </div>
          <div
            className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border border-[#1a1008] ${
              isWhite ? 'bg-[var(--rc-ivory)]' : 'bg-[#1a1008]'
            }`}
            title={isWhite ? t('white') : t('black')}
          />
        </div>

        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <h3 className="font-semibold text-[var(--rc-ivory)] text-xs truncate max-w-[9.5rem]">
              {player
                ? isChessEngine
                  ? t('chessEngine')
                  : player.name
                : t('waitingForColor').replace('{color}', roleLabel)}
            </h3>
            {player && (
              <span title={player.connected ? t('online') : t('disconnected')}>
                {player.connected ? (
                  <Wifi className="w-3 h-3 text-emerald-400/80" />
                ) : (
                  <WifiOff className="w-3 h-3 text-rose-400 animate-pulse" />
                )}
              </span>
            )}
          </div>
          <div className="flex items-center gap-1.5 text-[10px] text-[var(--rc-text-muted)]">
            {player && <span className="font-mono text-[var(--rc-gold)]/80">Elo {player.rating}</span>}
            <span className="font-display tracking-wide uppercase text-[9px] opacity-80">
              {isWhite ? t('white') : t('black')}
            </span>
            <span className="opacity-80">{capturedPiecesComponent}</span>
          </div>
        </div>
      </div>

      {timeControlMinutes > 0 && (
        <div
          className={`shrink-0 flex items-center gap-1.5 px-2 py-1 rounded-md font-mono font-bold text-sm tracking-wider border ${
            isLowTime
              ? 'bg-rose-500/15 text-rose-300 border-rose-500/40 animate-pulse'
              : isTurn
                ? 'bg-[var(--rc-bronze)]/20 text-[var(--rc-gold)] border-[var(--rc-gold)]/35'
                : 'bg-black/30 text-[var(--rc-text-muted)] border-[var(--rc-border)]'
          }`}
        >
          {isTurn && timerSeconds > 0 && (
            <span className={`w-1 h-1 rounded-full ${isLowTime ? 'bg-rose-400' : 'bg-[var(--rc-gold)] animate-pulse'}`} />
          )}
          <span>{formatTime(timerSeconds)}</span>
        </div>
      )}
    </div>
  );
};

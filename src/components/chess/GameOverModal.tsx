import React, { useEffect } from 'react';
import { GameOverInfo } from '../../types/chess';
import confetti from 'canvas-confetti';
import { Trophy, Handshake, AlertTriangle, Download, RotateCw, ArrowLeft } from 'lucide-react';
import { useI18n, type TranslationKey } from '../../services/i18n';

interface GameOverModalProps {
  info: GameOverInfo;
  playerColor: 'w' | 'b' | 'spectator';
  onRematch: () => void;
  onLeave: () => void;
  pgn: string;
}

export const GameOverModal: React.FC<GameOverModalProps> = ({ info, playerColor, onRematch, onLeave, pgn }) => {
  const { t } = useI18n();
  const isWinner = info.winner === playerColor;
  const isDraw = info.winner === null;
  const winningColor = info.winner === 'w' ? t('white') : t('black');

  const resultMessages: Record<GameOverInfo['reason'], TranslationKey> = {
    checkmate: 'checkmateResult',
    stalemate: 'stalemateResult',
    repetition: 'repetitionResult',
    insufficient: 'insufficientResult',
    '50moves': 'fiftyMoveResult',
    timeout: 'timeoutResult',
    resignation: 'resignationResult',
    agreed: 'agreedDrawResult',
    abandonment: 'abandonmentResult'
  };
  const resultMessage = t(resultMessages[info.reason]).replace('{color}', winningColor);

  useEffect(() => {
    if (isWinner || isDraw) {
      try {
        confetti({
          particleCount: isWinner ? 100 : 50,
          spread: 70,
          origin: { y: 0.6 },
          colors: ['#c9a45c', '#8c6a3c', '#e8dcc8', '#d4783c']
        });
      } catch (e) {
        console.warn('Confetti fail', e);
      }
    }
  }, [isWinner, isDraw]);

  const renderHeader = () => {
    if (isDraw) {
      return (
        <>
          <div className="w-16 h-16 rounded-full bg-[var(--rc-bronze)]/20 border border-[var(--rc-gold)]/40 flex items-center justify-center text-[var(--rc-gold)] mb-3 mx-auto">
            <Handshake className="w-8 h-8" />
          </div>
          <h2 className="font-display text-2xl text-[var(--rc-ivory)] tracking-wide uppercase">{t('gameDrawn')}</h2>
        </>
      );
    }
    if (isWinner) {
      return (
        <>
          <div className="w-16 h-16 rounded-full bg-emerald-500/15 border border-emerald-500/35 flex items-center justify-center text-emerald-400 mb-3 mx-auto">
            <Trophy className="w-8 h-8 animate-bounce" />
          </div>
          <h2 className="font-display text-2xl text-emerald-400 tracking-wide uppercase">{t('youWon')}</h2>
        </>
      );
    }
    if (playerColor === 'spectator') {
      return (
        <>
          <div className="w-16 h-16 rounded-full bg-[var(--rc-bronze)]/20 border border-[var(--rc-gold)]/40 flex items-center justify-center text-[var(--rc-gold)] mb-3 mx-auto">
            <Trophy className="w-8 h-8" />
          </div>
          <h2 className="font-display text-2xl text-[var(--rc-ivory)] tracking-wide uppercase">
            {t('winnerColor').replace('{color}', winningColor)}
          </h2>
        </>
      );
    }
    return (
      <>
        <div className="w-16 h-16 rounded-full bg-rose-500/15 border border-rose-500/35 flex items-center justify-center text-rose-400 mb-3 mx-auto">
          <AlertTriangle className="w-8 h-8" />
        </div>
        <h2 className="font-display text-2xl text-rose-400 tracking-wide uppercase">{t('youLost')}</h2>
      </>
    );
  };

  const handleDownloadPgn = () => {
    const blob = new Blob([pgn], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `royale_chess_${Date.now()}.pgn`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[var(--rc-overlay)] backdrop-blur-md animate-in fade-in duration-300">
      <div className="rc-hud-panel w-full max-w-md rounded-2xl p-6 text-center border-[var(--rc-gold)]/30">
        {renderHeader()}
        <div className="rc-gold-rule my-4 mx-auto max-w-[200px]" />
        <p className="text-sm font-medium text-[var(--rc-text-muted)] mb-6 px-2">{resultMessage}</p>
        <div className="space-y-3">
          <button
            onClick={onRematch}
            className="w-full flex items-center justify-center gap-2 py-3 px-4 bg-[var(--rc-bronze)]/80 hover:bg-[var(--rc-bronze)] text-[var(--rc-ivory)] font-bold rounded-xl border border-[var(--rc-gold)]/30 transition-transform active:scale-[0.98]"
          >
            <RotateCw className="w-5 h-5" />
            <span>{t('rematch')}</span>
          </button>
          <div className="grid grid-cols-2 gap-3">
            <button
              onClick={handleDownloadPgn}
              className="flex items-center justify-center gap-2 py-2.5 px-3 bg-black/35 hover:bg-black/50 text-[var(--rc-ivory)] font-semibold rounded-xl border border-[var(--rc-border)] transition-all"
            >
              <Download className="w-4 h-4" />
              <span className="text-xs">{t('downloadPgn')}</span>
            </button>
            <button
              onClick={onLeave}
              className="flex items-center justify-center gap-2 py-2.5 px-3 bg-black/35 hover:bg-black/50 text-[var(--rc-ivory)] font-semibold rounded-xl border border-[var(--rc-border)] transition-all"
            >
              <ArrowLeft className="w-4 h-4" />
              <span className="text-xs">{t('backToLobby')}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

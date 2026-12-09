import React, { useEffect, useRef } from 'react';
import { useI18n } from '../../services/i18n';

interface MoveHistoryProps {
  history: Array<{
    color: 'w' | 'b';
    from: string;
    to: string;
    san: string;
    piece: string;
  }>;
  pgn: string;
  onSelectMove?: (moveIndex: number) => void;
}

export const MoveHistory: React.FC<MoveHistoryProps> = ({ history }) => {
  const { t } = useI18n();
  const scrollRef = useRef<HTMLDivElement>(null);

  const movePairs: Array<{ moveNumber: number; w?: string; b?: string }> = [];
  for (let i = 0; i < history.length; i += 2) {
    movePairs.push({
      moveNumber: Math.floor(i / 2) + 1,
      w: history[i]?.san,
      b: history[i + 1]?.san
    });
  }

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [history.length]);

  return (
    <div className="rc-hud-panel flex flex-col h-full rounded-xl overflow-hidden select-none">
      <div className="flex items-center justify-between px-3 py-2 border-b border-[var(--rc-border)]">
        <span className="font-display text-[10px] tracking-[0.16em] uppercase text-[var(--rc-gold)]">
          {t('moveHistory')}
        </span>
        <span className="font-mono text-[10px] bg-black/35 px-2 py-0.5 rounded text-[var(--rc-ivory)]/80 border border-[var(--rc-border)]">
          {history.length} {history.length === 1 ? t('move') : t('moves')}
        </span>
      </div>

      <div ref={scrollRef} className="flex-1 overflow-y-auto p-2 space-y-0.5 min-h-0">
        {movePairs.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-[var(--rc-text-muted)] text-xs py-8">
            <span className="font-display text-lg mb-1 opacity-50">♚</span>
            <span>{t('noMoves')}</span>
          </div>
        ) : (
          movePairs.map((pair, idx) => {
            const isLastWhite = history.length - 1 === idx * 2;
            const isLastBlack = history.length - 1 === idx * 2 + 1;
            return (
              <div
                key={pair.moveNumber}
                className="flex items-center px-2 py-1 rounded-lg font-mono text-xs hover:bg-black/25 transition-colors"
              >
                <span className="w-8 text-[var(--rc-text-muted)] font-bold">{pair.moveNumber}.</span>
                <div className="flex-1 grid grid-cols-2 gap-2">
                  <span
                    className={`px-2 py-0.5 rounded ${
                      isLastWhite
                        ? 'bg-[var(--rc-bronze)]/35 text-[var(--rc-gold)] font-bold border border-[var(--rc-gold)]/35'
                        : 'text-[var(--rc-ivory)]'
                    }`}
                  >
                    {pair.w}
                  </span>
                  {pair.b && (
                    <span
                      className={`px-2 py-0.5 rounded ${
                        isLastBlack
                          ? 'bg-[var(--rc-bronze)]/35 text-[var(--rc-gold)] font-bold border border-[var(--rc-gold)]/35'
                          : 'text-[var(--rc-text-muted)]'
                      }`}
                    >
                      {pair.b}
                    </span>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};

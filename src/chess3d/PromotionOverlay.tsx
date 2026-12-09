import { ChessPiece } from '../components/chess/ChessPiece';
import { PieceColor } from '../types/chess';
import { useI18n } from '../services/i18n';

interface Props {
  color: PieceColor;
  onChoose: (p: 'q' | 'r' | 'b' | 'n') => void;
  onCancel: () => void;
}

export function PromotionOverlay({ color, onChoose, onCancel }: Props) {
  const { t } = useI18n();
  return (
    <div className="absolute inset-0 z-50 flex items-center justify-center bg-[var(--rc-overlay)] backdrop-blur-sm">
      <div className="rc-hud-panel p-5 rounded-2xl max-w-xs w-full text-center border-[var(--rc-gold)]/35">
        <h3 className="font-display text-sm text-[var(--rc-gold)] uppercase tracking-[0.18em] mb-4">
          {t('promotePiece')}
        </h3>
        <div className="grid grid-cols-2 gap-3 mb-4">
          {(['q', 'r', 'b', 'n'] as const).map((pType) => (
            <button
              key={pType}
              onClick={() => onChoose(pType)}
              className="flex flex-col items-center justify-center p-4 rounded-xl bg-black/35 hover:bg-[var(--rc-bronze)]/30 border border-[var(--rc-border)] hover:border-[var(--rc-gold)]/50 transition-all group"
            >
              <div className="w-12 h-12 group-hover:scale-110 transition-transform">
                <ChessPiece type={pType} color={color} />
              </div>
              <span className="text-xs font-semibold text-[var(--rc-ivory)]/80 mt-2">
                {pType === 'q'
                  ? t('queen')
                  : pType === 'r'
                    ? t('rook')
                    : pType === 'b'
                      ? t('bishop')
                      : t('knight')}
              </span>
            </button>
          ))}
        </div>
        <button
          onClick={onCancel}
          className="py-2 px-4 bg-black/40 hover:bg-black/55 text-[var(--rc-text-muted)] text-xs font-semibold rounded-lg w-full border border-[var(--rc-border)]"
        >
          {t('cancel')}
        </button>
      </div>
    </div>
  );
}

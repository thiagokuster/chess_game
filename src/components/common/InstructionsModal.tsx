import React from 'react';
import { X, BookOpen, Crown, Handshake, RefreshCw, Swords } from 'lucide-react';
import { useI18n } from '../../services/i18n';

interface InstructionsModalProps {
  onClose: () => void;
}

export const InstructionsModal: React.FC<InstructionsModalProps> = ({ onClose }) => {
  const { t } = useI18n();
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[var(--rc-overlay)] backdrop-blur-md animate-in fade-in duration-300 select-none">
      <div className="rc-frame w-full max-w-2xl rounded-2xl p-6 relative max-h-[90vh] flex flex-col">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-2 text-[var(--rc-text-muted)] hover:text-[var(--rc-ivory)] bg-black/30 hover:bg-black/45 rounded-full transition-all"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-3 mb-5 shrink-0">
          <div className="w-11 h-11 rounded-xl bg-[var(--rc-bronze)]/25 border border-[var(--rc-gold)]/35 flex items-center justify-center text-[var(--rc-gold)]">
            <BookOpen className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-display text-lg text-[var(--rc-ivory)] tracking-wide">{t('instructionsTitle')}</h2>
            <p className="text-xs text-[var(--rc-text-muted)]">{t('instructionsSubtitle')}</p>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto space-y-4 pr-1 text-xs sm:text-sm text-[var(--rc-text-muted)]">
          <div className="bg-black/25 p-4 rounded-xl border border-[var(--rc-border)] space-y-2">
            <div className="flex items-center gap-2 text-[var(--rc-gold)] font-display text-sm tracking-wide">
              <Swords className="w-4 h-4" />
              <h3>{t('createJoinInstructions')}</h3>
            </div>
            <p className="leading-relaxed text-[var(--rc-ivory)]/80">
              {t('createRoomInstructions')}
              <br />
              {t('joinRoomInstructions')}
            </p>
          </div>

          <div className="bg-black/25 p-4 rounded-xl border border-[var(--rc-border)] space-y-2">
            <div className="flex items-center gap-2 text-[var(--rc-gold)] font-display text-sm tracking-wide">
              <Crown className="w-4 h-4" />
              <h3>{t('chessRules')}</h3>
            </div>
            <p className="leading-relaxed text-[var(--rc-ivory)]/80">
              • {t('castlingInstructions')}
              <br />• {t('enPassantInstructions')}
              <br />• {t('promotionInstructions')}
            </p>
          </div>

          <div className="bg-black/25 p-4 rounded-xl border border-[var(--rc-border)] space-y-2">
            <div className="flex items-center gap-2 text-[var(--rc-gold)] font-display text-sm tracking-wide">
              <Handshake className="w-4 h-4" />
              <h3>{t('drawTools')}</h3>
            </div>
            <p className="leading-relaxed text-[var(--rc-ivory)]/80">
              • {t('takebackInstructions')}
              <br />• {t('drawRulesInstructions')}
            </p>
          </div>

          <div className="bg-black/25 p-4 rounded-xl border border-[var(--rc-border)] space-y-2">
            <div className="flex items-center gap-2 text-[var(--rc-gold)] font-display text-sm tracking-wide">
              <RefreshCw className="w-4 h-4" />
              <h3>{t('reconnectTitle')}</h3>
            </div>
            <p className="leading-relaxed text-[var(--rc-ivory)]/80">{t('reconnectBody')}</p>
          </div>
        </div>

        <div className="pt-4 border-t border-[var(--rc-border)] flex justify-end shrink-0">
          <button onClick={onClose} className="rc-btn-primary px-6 py-2.5 rounded-xl text-xs font-semibold">
            {t('gotItPlay')}
          </button>
        </div>
      </div>
    </div>
  );
};

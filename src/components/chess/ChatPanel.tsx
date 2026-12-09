import React, { useEffect, useRef, useState } from 'react';
import { ChatMessage } from '../../types/chess';
import { Send, Smile } from 'lucide-react';
import { useI18n } from '../../services/i18n';

interface ChatPanelProps {
  messages: ChatMessage[];
  onSendMessage: (text: string) => void;
  currentUser: string;
}

const quickEmojis = ['👍', '👏', '🔥', '👑', '🤔', '🤝', 'gg!'];

export const ChatPanel: React.FC<ChatPanelProps> = ({ messages, onSendMessage, currentUser }) => {
  const { t } = useI18n();
  const [text, setText] = useState('');
  const [showEmojis, setShowEmojis] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages.length]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (text.trim()) {
      onSendMessage(text.trim());
      setText('');
      setShowEmojis(false);
    }
  };

  const handleQuickEmoji = (emoji: string) => {
    onSendMessage(emoji);
    setShowEmojis(false);
  };

  const localizeSystemMessage = (message: string) => {
    const lowerMessage = message.toLocaleLowerCase('pt-BR');
    const color = message.startsWith('Brancas') ? t('white') : t('black');

    if (lowerMessage.includes('reconectou-se à partida.')) {
      return t('reconnectedRoom').replace('{name}', message.replace(' reconectou-se à partida.', ''));
    }
    if (lowerMessage.endsWith('entrou na sala.') || lowerMessage.endsWith('entrou na partida.')) {
      const name = message.replace(/ entrou na (sala|partida)\.$/, '');
      return t('joinedRoom').replace('{name}', name);
    }
    if (lowerMessage.includes('solicitaram para desfazer') || lowerMessage.includes('pediram para voltar')) {
      return t('takebackRequestedBy').replace('{color}', color);
    }
    if (lowerMessage.includes('pedido de voltar jogada foi aceito')) return t('takebackAccepted');
    if (lowerMessage.includes('pedido de voltar jogada foi recusado')) return t('takebackDeclined');
    if (lowerMessage.includes('ofereceram empate') || lowerMessage.includes('propuseram empate')) {
      return t('drawOfferedBy').replace('{color}', color);
    }
    if (lowerMessage.includes('oferta de empate foi aceita')) return t('drawOfferAccepted');
    if (lowerMessage.includes('oferta de empate foi recusada')) return t('drawOfferDeclined');
    if (lowerMessage.includes('propuseram revanche')) return t('rematchRequestedBy').replace('{color}', color);
    if (lowerMessage.includes('revanche aceita')) return t('rematchStarted');
    if (lowerMessage.includes('se desconectaram.')) {
      const disconnected = lowerMessage.includes('brancas') ? t('white') : t('black');
      return t('disconnectedAlert').replace('{color}', disconnected);
    }
    return message;
  };

  return (
    <div className="rc-hud-panel flex flex-col h-full rounded-xl overflow-hidden">
      <div className="flex items-center justify-between px-3 py-2 border-b border-[var(--rc-border)]">
        <span className="font-display text-[10px] tracking-[0.16em] uppercase text-[var(--rc-gold)]">
          {t('matchChat')}
        </span>
        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400/90 animate-pulse" />
      </div>

      <div ref={scrollRef} className="flex-1 overflow-y-auto p-2.5 space-y-2 min-h-0 text-xs">
        {messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-[var(--rc-text-muted)] py-8 select-none">
            <Smile className="w-5 h-5 mb-1.5 opacity-50" />
            <span>{t('emptyChat')}</span>
          </div>
        ) : (
          messages.map((m) => {
            if (m.system) {
              return (
                <div
                  key={m.id}
                  className="mx-auto my-1.5 py-1 px-3 rounded-full bg-[var(--rc-bronze)]/15 border border-[var(--rc-gold)]/25 text-[var(--rc-gold)] text-center text-[11px] font-medium max-w-[92%]"
                >
                  {localizeSystemMessage(m.text)}
                </div>
              );
            }

            const isMe = m.sender === currentUser;
            return (
              <div key={m.id} className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}>
                <span className="text-[10px] text-[var(--rc-text-muted)] mb-0.5 px-1">{m.sender}</span>
                <div
                  className={`px-3 py-1.5 rounded-xl max-w-[85%] break-words ${
                    isMe
                      ? 'bg-[var(--rc-bronze)]/55 text-[var(--rc-ivory)] rounded-tr-sm border border-[var(--rc-gold)]/25'
                      : 'bg-black/40 text-[var(--rc-ivory)]/90 rounded-tl-sm border border-[var(--rc-border)]'
                  }`}
                >
                  {m.text}
                </div>
              </div>
            );
          })
        )}
      </div>

      {showEmojis && (
        <div className="flex items-center gap-1.5 p-2 bg-black/40 border-t border-[var(--rc-border)]">
          <span className="text-[11px] text-[var(--rc-text-muted)] mr-1 font-semibold">{t('quick')}</span>
          {quickEmojis.map((e, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => handleQuickEmoji(e)}
              className="px-2 py-1 rounded bg-black/40 hover:bg-[var(--rc-bronze)]/40 text-[var(--rc-ivory)] transition-all"
            >
              {e}
            </button>
          ))}
        </div>
      )}

      <form onSubmit={handleSubmit} className="flex items-center gap-1.5 p-2 border-t border-[var(--rc-border)]">
        <button
          type="button"
          onClick={() => setShowEmojis(!showEmojis)}
          className={`p-2 rounded-lg transition-colors ${
            showEmojis
              ? 'bg-[var(--rc-bronze)]/50 text-[var(--rc-ivory)]'
              : 'text-[var(--rc-text-muted)] hover:text-[var(--rc-ivory)] hover:bg-black/30'
          }`}
          title={t('quickReactions')}
        >
          <Smile className="w-4 h-4" />
        </button>
        <input
          type="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={t('chatPlaceholder')}
          className="flex-1 bg-[var(--rc-input)] border border-[var(--rc-border)] rounded-lg px-3 py-2 text-xs text-[var(--rc-ivory)] placeholder:text-[var(--rc-text-muted)] focus:outline-none focus:ring-1 focus:ring-[var(--rc-gold)]/40"
        />
        <button
          type="submit"
          disabled={!text.trim()}
          className="p-2 bg-[var(--rc-bronze)]/70 hover:bg-[var(--rc-bronze)] disabled:opacity-40 text-[var(--rc-ivory)] rounded-lg transition-all border border-[var(--rc-gold)]/20"
        >
          <Send className="w-4 h-4" />
        </button>
      </form>
    </div>
  );
};

import React from 'react';
import { Bot, Globe, Swords, Users } from 'lucide-react';
import { useI18n } from '../../../services/i18n';

export type LobbyTab = 'create' | 'join' | 'bot' | 'local';

const ORDER: LobbyTab[] = ['create', 'join', 'bot', 'local'];
const TONE: Record<LobbyTab, string> = {
  create: '#e7d3a1',
  join: '#d5e3d2',
  bot: '#ead4c2',
  local: '#e6d7b4'
};

export const FolderTabs: React.FC<{ active: LobbyTab; onSelect: (tab: LobbyTab) => void }> = ({ active, onSelect }) => {
  const { t } = useI18n();
  const tabs: Array<{ id: LobbyTab; label: string; icon: React.ReactNode }> = [
    { id: 'create', label: t('createTab'), icon: <Swords className="w-4 h-4" aria-hidden="true" /> },
    { id: 'join', label: t('joinTab'), icon: <Globe className="w-4 h-4" aria-hidden="true" /> },
    { id: 'bot', label: t('botTab'), icon: <Bot className="w-4 h-4" aria-hidden="true" /> },
    { id: 'local', label: t('localTab'), icon: <Users className="w-4 h-4" aria-hidden="true" /> }
  ];

  const move = (key: string) => {
    const index = ORDER.indexOf(active);
    if (key === 'ArrowDown' || key === 'ArrowRight') return ORDER[(index + 1) % ORDER.length];
    if (key === 'ArrowUp' || key === 'ArrowLeft') return ORDER[(index + ORDER.length - 1) % ORDER.length];
    if (key === 'Home') return ORDER[0];
    if (key === 'End') return ORDER[ORDER.length - 1];
    return null;
  };

  return (
    <div
      className="rc-area-folders rc-folders rc-drop"
      role="tablist"
      aria-label={t('createTab')}
      style={{ ['--d' as string]: '120ms' }}
      onKeyDown={(event) => {
        const next = move(event.key);
        if (!next) return;
        event.preventDefault();
        onSelect(next);
        requestAnimationFrame(() => document.getElementById(`lobby-tab-${next}`)?.focus());
      }}
    >
      {tabs.map((tab) => {
        const selected = active === tab.id;
        return (
          <button
            key={tab.id}
            id={`lobby-tab-${tab.id}`}
            type="button"
            role="tab"
            aria-selected={selected}
            aria-controls={`lobby-panel-${tab.id}`}
            tabIndex={selected ? 0 : -1}
            className="rc-folder"
            style={{ background: TONE[tab.id], zIndex: selected ? 2 : 1 }}
            onClick={() => onSelect(tab.id)}
          >
            <span className="inline-flex items-center gap-2">
              {tab.icon}
              <span>{tab.label}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
};

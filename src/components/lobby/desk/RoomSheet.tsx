import React from 'react';
import { ArrowRight, Clock, Play, Shield, Trophy, Users } from 'lucide-react';
import { BotDifficulty } from '../../../services/aiService';
import { useI18n } from '../../../services/i18n';
import { PlayerColorPreference, TimeControl } from '../../../types/chess';
import { LobbyTab } from './FolderTabs';

const TIMES: TimeControl[] = [1, 3, 5, 10, 15, 30, 0];
const COLORS = ['w', 'b', 'random'] as const;

interface RoomSheetProps {
  activeTab: LobbyTab;
  timeControl: TimeControl;
  onTimeControl: (tc: TimeControl) => void;
  preferredColor: PlayerColorPreference;
  onPreferredColor: (color: PlayerColorPreference) => void;
  onCreate: () => void;
  inputCode: string;
  onInputCode: (value: string) => void;
  joinError: string;
  onJoinSubmit: (event: React.FormEvent) => void;
  botDifficulty: BotDifficulty;
  onBotDifficulty: (difficulty: BotDifficulty) => void;
  botColor: 'w' | 'b' | 'random';
  onBotColor: (color: 'w' | 'b' | 'random') => void;
  onStartBot: () => void;
  onStartLocal: () => void;
  formatTime: (tc: TimeControl) => string;
}

const Paperclip = () => (
  <svg className="rc-clip" width="28" height="46" viewBox="0 0 28 46" aria-hidden="true">
    <path d="M8 14c0-6 4-10 8-10s8 4 8 10v16c0 4-3 7-7 7s-7-3-7-7V16" fill="none" stroke="#b08a4a" strokeWidth="3" strokeLinecap="round" />
  </svg>
);

const Stamp: React.FC<{ onClick?: () => void; type?: 'button' | 'submit'; disabled?: boolean; children: React.ReactNode }> = ({
  onClick,
  type = 'button',
  disabled,
  children
}) => (
  <button type={type} onClick={onClick} disabled={disabled} className="rc-stamp inline-flex items-center justify-center gap-2">
    {children}
  </button>
);

export const RoomSheet: React.FC<RoomSheetProps> = ({
  activeTab,
  timeControl,
  onTimeControl,
  preferredColor,
  onPreferredColor,
  onCreate,
  inputCode,
  onInputCode,
  joinError,
  onJoinSubmit,
  botDifficulty,
  onBotDifficulty,
  botColor,
  onBotColor,
  onStartBot,
  onStartLocal,
  formatTime
}) => {
  const { t } = useI18n();

  const clocks = (label: string) => (
    <div>
      <p className="rc-kicker mb-2 inline-flex items-center gap-1.5" id="lobby-clock-label">
        <Clock className="w-3.5 h-3.5" aria-hidden="true" />
        {label}
      </p>
      <div className="grid grid-cols-4 gap-2" role="group" aria-labelledby="lobby-clock-label">
        {TIMES.map((tc) => (
          <button
            key={tc}
            type="button"
            onClick={() => onTimeControl(tc)}
            aria-pressed={timeControl === tc}
            className={timeControl === tc ? 'rc-clock rc-clock-on' : 'rc-clock'}
          >
            {formatTime(tc)}
          </button>
        ))}
      </div>
    </div>
  );

  const colors = (value: 'w' | 'b' | 'random', onPick: (color: 'w' | 'b' | 'random') => void) => (
    <div>
      <p className="rc-kicker mb-2 inline-flex items-center gap-1.5" id="lobby-color-label">
        <Shield className="w-3.5 h-3.5" aria-hidden="true" />
        {t('playerColor')}
      </p>
      <div className="grid grid-cols-3 gap-2" role="group" aria-labelledby="lobby-color-label">
        {COLORS.map((col) => (
          <button
            key={col}
            type="button"
            onClick={() => onPick(col)}
            aria-pressed={value === col}
            className={value === col ? 'rc-chip rc-chip-on' : 'rc-chip'}
          >
            <span className="mr-1" aria-hidden="true">{col === 'w' ? '♔' : col === 'b' ? '♚' : '🎲'}</span>
            {col === 'w' ? t('white') : col === 'b' ? t('black') : t('random')}
          </button>
        ))}
      </div>
    </div>
  );

  return (
    <section className="rc-area-sheet rc-drop" style={{ ['--d' as string]: '170ms' }}>
      <div className="rc-paper rc-sheet rc-tilt" style={{ ['--tilt' as string]: '-0.7deg' }}>
        <Paperclip />
        <div key={activeTab} id={`lobby-panel-${activeTab}`} role="tabpanel" aria-labelledby={`lobby-tab-${activeTab}`} className="rc-sheet-body space-y-5">
          {activeTab === 'create' && (
            <>
              <div className="flex items-start justify-between gap-3 border-b border-[#c8ad84] pb-3">
                <div>
                  <h3>{t('privateRoomSettings')}</h3>
                  <p className="rc-muted mt-1">{t('createRoomDescription')}</p>
                </div>
                <span className="rc-chip px-2 py-1 text-[10px] font-mono shrink-0">{t('twoPlayers')}</span>
              </div>
              {clocks(t('timeControl'))}
              {colors(preferredColor, onPreferredColor)}
              <Stamp onClick={onCreate}>
                <Play className="w-4 h-4" aria-hidden="true" />
                {t('createRoomAction')}
              </Stamp>
            </>
          )}

          {activeTab === 'join' && (
            <form onSubmit={onJoinSubmit} className="space-y-5">
              <div className="border-b border-[#c8ad84] pb-3">
                <h3>{t('joinRoomTitle')}</h3>
                <p className="rc-muted mt-1">{t('joinRoomDescription')}</p>
              </div>
              <div>
                <label htmlFor="lobby-room-code" className="rc-kicker mb-2 block">{t('roomAccessCode')}</label>
                <input
                  id="lobby-room-code"
                  type="text"
                  value={inputCode}
                  onChange={(event) => onInputCode(event.target.value)}
                  placeholder={t('codePlaceholder')}
                  maxLength={10}
                  className="rc-code"
                  aria-invalid={joinError ? true : undefined}
                  aria-describedby={joinError ? 'lobby-join-error' : undefined}
                />
                {joinError && <p id="lobby-join-error" className="text-xs font-semibold text-[#9f1239] mt-2" role="alert">{joinError}</p>}
              </div>
              <Stamp type="submit" disabled={!inputCode.trim()}>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
                {t('joinMatch')}
              </Stamp>
            </form>
          )}

          {activeTab === 'bot' && (
            <>
              <div className="border-b border-[#c8ad84] pb-3">
                <h3>{t('botTitle')}</h3>
                <p className="rc-muted mt-1">{t('botDescription')}</p>
              </div>
              <div>
                <p className="rc-kicker mb-2 inline-flex items-center gap-1.5">
                  <Trophy className="w-3.5 h-3.5" aria-hidden="true" />
                  {t('aiDifficulty')}
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {(['easy', 'medium', 'hard'] as const).map((diff) => (
                    <button
                      key={diff}
                      type="button"
                      onClick={() => onBotDifficulty(diff)}
                      aria-pressed={botDifficulty === diff}
                      className={botDifficulty === diff ? 'rc-chip rc-chip-on' : 'rc-chip'}
                    >
                      {diff === 'easy' ? t('beginner') : diff === 'medium' ? t('intermediate') : t('difficult')}
                    </button>
                  ))}
                </div>
              </div>
              {colors(botColor, onBotColor)}
              <Stamp onClick={onStartBot}>
                <Play className="w-4 h-4" aria-hidden="true" />
                {t('startBotGame')}
              </Stamp>
            </>
          )}

          {activeTab === 'local' && (
            <>
              <div className="border-b border-[#c8ad84] pb-3">
                <h3>{t('localGameTitle')}</h3>
                <p className="rc-muted mt-1">{t('localGameDescription')}</p>
              </div>
              {clocks(t('globalTimeControl'))}
              <Stamp onClick={onStartLocal}>
                <Users className="w-4 h-4" aria-hidden="true" />
                {t('startLocalGame')}
              </Stamp>
            </>
          )}
        </div>
      </div>
    </section>
  );
};

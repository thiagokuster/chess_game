import React, { useState } from 'react';
import { HelpCircle, Volume2, VolumeX } from 'lucide-react';
import { BotDifficulty } from '../../services/aiService';
import { ProfileService } from '../../services/profileService';
import { ChessAvatar, PlayerColorPreference, PublicRoomInfo, TimeControl, UserProfile } from '../../types/chess';
import { InstructionsModal } from '../common/InstructionsModal';
import { UserProfileModal } from '../common/UserProfileModal';
import { ThemeToggle } from '../common/ThemeToggle';
import { LanguageSelector } from '../common/LanguageSelector';
import { useI18n } from '../../services/i18n';
import { ChessBoardHero } from './desk/ChessBoardHero';
import { CorkBoard } from './desk/CorkBoard';
import { DeskScene } from './desk/DeskScene';
import { FolderTabs, LobbyTab } from './desk/FolderTabs';
import { IdBadge } from './desk/IdBadge';
import { ReportPad } from './desk/ReportPad';
import { RoomSheet } from './desk/RoomSheet';
import { AudioMixerButton } from '../chess/AudioPanel';

interface LobbyScreenProps {
  onStartOnlineRoom: (config: { timeControl: TimeControl; preferredColor: PlayerColorPreference }) => void;
  onJoinRoom: (roomCode: string) => void;
  onStartBotGame: (difficulty: BotDifficulty, playerColor: 'w' | 'b' | 'random') => void;
  onStartLocalGame: (timeControl: TimeControl) => void;
  publicRooms: PublicRoomInfo[];
  onRefreshRooms: () => void;
  soundEnabled: boolean;
  onToggleSound: () => void;
  isRealSocketConnected: boolean;
}

export const LobbyScreen: React.FC<LobbyScreenProps> = ({
  onStartOnlineRoom,
  onJoinRoom,
  onStartBotGame,
  onStartLocalGame,
  publicRooms,
  onRefreshRooms,
  soundEnabled,
  onToggleSound,
  isRealSocketConnected
}) => {
  const { t } = useI18n();
  const [activeTab, setActiveTab] = useState<LobbyTab>('create');
  const [profile, setProfile] = useState<UserProfile>(() => ProfileService.getProfile());
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [showInstructionsModal, setShowInstructionsModal] = useState(false);

  const [timeControl, setTimeControl] = useState<TimeControl>(10);
  const [preferredColor, setPreferredColor] = useState<PlayerColorPreference>('random');

  const [inputCode, setInputCode] = useState('');
  const [joinError, setJoinError] = useState('');

  const [botDifficulty, setBotDifficulty] = useState<BotDifficulty>('medium');
  const [botColor, setBotColor] = useState<'w' | 'b' | 'random'>('w');

  const handleUpdateProfile = (input: { name: string; avatar: ChessAvatar; avatarImage: string | null }) => {
    const updated = ProfileService.updateProfile(input);
    setProfile(updated);
  };

  const handleJoinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const code = inputCode.trim().toUpperCase();
    if (!code || code.length < 5) {
      setJoinError(t('invalidRoomCode'));
      return;
    }
    setJoinError('');
    onJoinRoom(code);
  };

  const formatTimeControlLabel = (tc: TimeControl) => {
    if (tc === 0) return t('noTime');
    if (tc === 1) return t('oneMinuteBullet');
    if (tc === 3) return t('threeMinuteBlitz');
    if (tc === 5) return t('fiveMinuteBlitz');
    if (tc === 10) return t('tenMinuteRapid');
    if (tc === 15) return t('fifteenMinuteRapid');
    return t('thirtyMinuteClassical');
  };

  return (
    <DeskScene>
      <header className="rc-pen-tray rc-drop">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-full bg-[#1a1008] border border-[#c6a15a] flex items-center justify-center font-display text-xl text-[#f6edd8]" aria-hidden="true">
            ♛
          </div>
          <div className="min-w-0">
            <h1 className="font-display text-lg tracking-[0.08em] text-[#f6edd8]">Royale Chess</h1>
            <div className="flex items-center gap-1.5 text-[10px] text-[#e7d3b0]">
              <span className={`w-1.5 h-1.5 rounded-full ${isRealSocketConnected ? 'bg-emerald-400' : 'bg-[#e7c98a]'}`} />
              <span>{isRealSocketConnected ? t('connected') : t('localMode')}</span>
            </div>
          </div>
        </div>

        <div className="rc-pen-tools">
          <button type="button" onClick={() => setShowInstructionsModal(true)} className="rc-pen-btn text-xs font-semibold" title={t('rules')}>
            <HelpCircle className="w-3.5 h-3.5 text-[#e7c98a]" aria-hidden="true" />
            <span className="hidden md:inline">{t('rules')}</span>
          </button>
          <div className="rc-pen-btn">
            <LanguageSelector />
            <ThemeToggle />
          </div>
          <button
            type="button"
            onClick={onToggleSound}
            className="rc-pen-btn"
            title={soundEnabled ? t('soundOn') : t('soundOff')}
            aria-pressed={soundEnabled}
          >
            {soundEnabled ? <Volume2 className="w-4 h-4 text-emerald-300" aria-hidden="true" /> : <VolumeX className="w-4 h-4" aria-hidden="true" />}
          </button>
          <AudioMixerButton className="rc-pen-btn" />
          <IdBadge profile={profile} onOpen={() => setShowProfileModal(true)} />
        </div>
      </header>

      <main className="rc-desk-grid">
        <FolderTabs active={activeTab} onSelect={setActiveTab} />
        <ChessBoardHero />
        <CorkBoard rooms={publicRooms} onJoin={onJoinRoom} onRefresh={onRefreshRooms} formatTime={formatTimeControlLabel} />
        <RoomSheet
          activeTab={activeTab}
          timeControl={timeControl}
          onTimeControl={setTimeControl}
          preferredColor={preferredColor}
          onPreferredColor={setPreferredColor}
          onCreate={() => onStartOnlineRoom({ timeControl, preferredColor })}
          inputCode={inputCode}
          onInputCode={setInputCode}
          joinError={joinError}
          onJoinSubmit={handleJoinSubmit}
          botDifficulty={botDifficulty}
          onBotDifficulty={setBotDifficulty}
          botColor={botColor}
          onBotColor={setBotColor}
          onStartBot={() => onStartBotGame(botDifficulty, botColor)}
          onStartLocal={() => onStartLocalGame(timeControl)}
          formatTime={formatTimeControlLabel}
        />
        <ReportPad profile={profile} />
      </main>

      <footer className="rc-desk-foot">
        Royale Chess · <span className="opacity-80">{t('footer')}</span>
      </footer>

      {showProfileModal && (
        <UserProfileModal profile={profile} onSave={handleUpdateProfile} onClose={() => setShowProfileModal(false)} />
      )}
      {showInstructionsModal && <InstructionsModal onClose={() => setShowInstructionsModal(false)} />}
    </DeskScene>
  );
};

import React from 'react';
import { UserProfile } from '../../../types/chess';
import { AvatarDisplay } from '../../common/AvatarDisplay';
import { useI18n } from '../../../services/i18n';

export const IdBadge: React.FC<{ profile: UserProfile; onOpen: () => void }> = ({ profile, onOpen }) => {
  const { t } = useI18n();

  return (
    <button type="button" className="rc-badge rc-tilt" style={{ ['--tilt' as string]: '-1.5deg' }} onClick={onOpen} title={t('profile')}>
      <AvatarDisplay
        avatar={profile.avatar}
        avatarImage={profile.avatarImage}
        className="w-9 h-9 rounded-sm overflow-hidden flex items-center justify-center bg-[#3a2616]/10 border border-[#c6a15a]"
        imgClassName="w-full h-full object-cover"
      />
      <span>
        <small>{t('profile')}</small>
        <strong>{profile.name}</strong>
        <em>Elo {profile.rating}</em>
      </span>
    </button>
  );
};

import React from 'react';
import { UserProfile } from '../../../types/chess';
import { useI18n } from '../../../services/i18n';

export const ReportPad: React.FC<{ profile: UserProfile }> = ({ profile }) => {
  const { t } = useI18n();

  return (
    <section className="rc-area-report rc-drop" style={{ ['--d' as string]: '260ms' }} aria-label={t('playerSummary')}>
      <div className="rc-paper rc-pad rc-tilt" style={{ ['--tilt' as string]: '1.1deg' }}>
        <h3 className="font-display text-base mb-2">{t('playerSummary')}</h3>
        <div className="rc-pad-line">
          <span>{t('winsLossesDraws')}</span>
          <b>
            {profile.wins}{t('winsShort')} / {profile.losses}{t('lossesShort')} / {profile.draws}{t('drawsShort')}
          </b>
        </div>
        <div className="rc-pad-line">
          <span>{t('ratingLabel')}</span>
          <b>{profile.rating} pts</b>
        </div>
        <div className="rc-pad-line">
          <span>{t('totalGames')}</span>
          <b>{profile.gamesPlayed} {t('games')}</b>
        </div>
      </div>
    </section>
  );
};

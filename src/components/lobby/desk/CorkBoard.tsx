import React from 'react';
import { PublicRoomInfo, TimeControl } from '../../../types/chess';
import { useI18n } from '../../../services/i18n';

const TILT = ['-1.6deg', '1.3deg', '-0.8deg', '1.8deg', '-1.2deg'];

export const CorkBoard: React.FC<{
  rooms: PublicRoomInfo[];
  onJoin: (code: string) => void;
  onRefresh: () => void;
  formatTime: (tc: TimeControl) => string;
}> = ({ rooms, onJoin, onRefresh, formatTime }) => {
  const { t } = useI18n();

  return (
    <section className="rc-area-cork rc-drop" style={{ ['--d' as string]: '200ms' }} aria-label={t('publicRooms')}>
      <div className="rc-cork rc-tilt" style={{ ['--tilt' as string]: '0.6deg' }}>
        <div className="flex items-center justify-between gap-2 mb-2">
          <h3 className="font-display text-sm">{t('publicRooms')}</h3>
          <button type="button" onClick={onRefresh} className="rc-chip px-2 py-1 text-[11px]">
            {t('refresh')}
          </button>
        </div>
        <div className="space-y-2 max-h-[280px] overflow-y-auto pr-1">
          {rooms.length === 0 ? (
            <div className="rc-postit" style={{ transform: 'rotate(-1.4deg)' }}>
              <p className="text-xs font-semibold">{t('noPublicRooms')}</p>
              <p className="text-[11px] mt-1">{t('inviteFriends')}</p>
            </div>
          ) : (
            rooms.map((room, index) => (
              <article key={room.code} className="rc-postit" style={{ transform: `rotate(${TILT[index % TILT.length]})` }}>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-bold truncate max-w-[140px]">{room.host}</p>
                    <p className="font-mono text-[11px] mt-0.5">Elo {room.hostRating}</p>
                    <p className="text-[11px] mt-1">
                      {t('code')} <strong className="font-mono">{room.code}</strong>
                      <span> · {formatTime(room.timeControl as TimeControl)}</span>
                    </p>
                  </div>
                  <button type="button" onClick={() => onJoin(room.code)} className="rc-chip px-2 py-1 text-[11px] shrink-0">
                    {t('play')}
                  </button>
                </div>
              </article>
            ))
          )}
        </div>
      </div>
    </section>
  );
};

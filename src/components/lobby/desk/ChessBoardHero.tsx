import React from 'react';
import { useI18n } from '../../../services/i18n';

const SETUP = ['rnbqkbnr', 'pppppppp', '........', '........', '........', '........', 'PPPPPPPP', 'RNBQKBNR'];

/** Silhuetas fechadas, viewBox 45. Sem traço interno. */
const BODY: Record<string, string> = {
  p: 'M22.5 8C17.4 8 14.2 11.4 14.2 15.6C14.2 18.4 15.7 20.8 18 22C14.2 23.4 11 27.4 11 32.4H34C34 27.4 30.8 23.4 27 22C29.3 20.8 30.8 18.4 30.8 15.6C30.8 11.4 27.6 8 22.5 8Z M12.5 34.2H32.5V36.7H12.5Z M10.5 38.2H34.5V41.8H10.5Z',
  r: 'M9 8H16V13H20V8H25V13H29V8H36V15H9Z M13 16H32L30.5 31H14.5Z M11 32.4H34V35H11Z M9 36.4H36V40.2H9Z',
  n: 'M18 96H82V84H74V76C74 68 82 58 78 48C74 38 80 28 68 20L60 6L48 18C40 20 28 28 16 38L10 46L20 52C28 54 32 60 24 70C20 76 26 78 26 84H18Z M44 30A4.2 4.2 0 1 0 44.2 30Z',
  b: 'M22.5 3.4A2.1 2.1 0 1 0 22.6 3.4Z M22.5 8L13.5 24L12 33C12 37 16 39.2 20 39.6V41H25V39.6C29 39.2 33 37 33 33L31.5 24Z M21.3 18H23.7V31H21.3Z M12 41.6H33V44.4H12Z',
  q: 'M8.2 16.2A2.15 2.15 0 1 0 8.3 16.2Z M15.6 11.8A2.15 2.15 0 1 0 15.7 11.8Z M22.5 7.6A2.45 2.45 0 1 0 22.6 7.6Z M29.4 11.8A2.15 2.15 0 1 0 29.5 11.8Z M36.8 16.2A2.15 2.15 0 1 0 36.9 16.2Z M9.2 18.6L14.2 27.6L22.5 20.6L30.8 27.6L35.8 18.6L38 34.2H7Z M12.5 35.6H32.5V38.2H12.5Z M10.2 39.4H34.8V42.8H10.2Z',
  k: 'M20.2 2.8H24.8V7.6H29.6V12.2H24.8V17H20.2V12.2H15.4V7.6H20.2Z M13.5 19.2H31.5L29.6 34.6H16.4Z M12.4 35.8H32.6V38.4H12.4Z M10.6 39.6H34.4V43H10.6Z'
};

function Glyph({ type, white, flip }: { type: string; white: boolean; flip?: boolean }) {
  return (
    <svg
      className={white ? 'rc-piece rc-piece-w' : 'rc-piece rc-piece-b'}
      viewBox={type === 'n' ? '0 0 100 100' : '0 0 45 45'}
      width={type === 'n' ? 100 : 45}
      height={type === 'n' ? 100 : 45}
      preserveAspectRatio="xMidYMid meet"
      aria-hidden="true"
      style={flip ? { transform: 'scaleX(-1)' } : undefined}
    >
      <path d={BODY[type]} fillRule="evenodd" />
    </svg>
  );
}

export const ChessBoardHero: React.FC = () => {
  const { t } = useI18n();

  return (
    <div className="rc-area-board rc-drop" style={{ ['--d' as string]: '70ms' }}>
      <div className="rc-blotter">
        <div className="rc-stitch">
          <div className="rc-board" aria-hidden="true">
            {SETUP.map((rank, row) =>
              [...rank].map((token, col) => {
                const piece = token === '.' ? null : token.toLowerCase();
                const white = token !== '.' && token === token.toUpperCase();
                return (
                  <span key={`${row}${col}`} className={`rc-sq ${(row + col) % 2 === 0 ? 'rc-sq-l' : 'rc-sq-d'}`}>
                    {piece && <Glyph type={piece} white={white} flip={piece === 'n' && col < 4} />}
                  </span>
                );
              })
            )}
          </div>
        </div>
      </div>
      <div className="rc-plaque">
        <p className="rc-kicker" style={{ color: '#e7c98a' }}>{t('platformTag')}</p>
        <h2>{t('heroTitle')}</h2>
        <p className="rc-muted" style={{ color: 'rgba(246,237,216,0.8)' }}>{t('heroDescription')}</p>
      </div>
    </div>
  );
};

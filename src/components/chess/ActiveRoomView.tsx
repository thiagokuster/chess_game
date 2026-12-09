import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Chess } from 'chess.js';
import { ChatMessage, GameMode, GameOverInfo, Player, RoomState } from '../../types/chess';
import { AIService, BotDifficulty } from '../../services/aiService';
import { ProfileService } from '../../services/profileService';
import { sound } from '../../services/soundService';
import { ChessBoard } from './ChessBoard';
import { ChessBoard3D, detectWebGL } from '../../chess3d';
import { PlayerCard } from './PlayerCard';
import { MoveHistory } from './MoveHistory';
import { ChatPanel } from './ChatPanel';
import { ControlsPanel } from './ControlsPanel';
import { GameOverModal } from './GameOverModal';
import { CapturedPieces } from './CapturedPieces';
import { ShieldAlert, Users, Copy, Check, Eye, PanelRightClose, PanelRightOpen } from 'lucide-react';
import { ThemeToggle } from '../common/ThemeToggle';
import { LanguageSelector } from '../common/LanguageSelector';
import { useI18n } from '../../services/i18n';
interface ActiveRoomViewProps {
  roomState: RoomState;
  gameMode: GameMode;
  myRole: 'w' | 'b' | 'spectator';
  onMakeMove: (move: { from: string; to: string; promotion?: string }) => void;
  onSendMessage: (text: string) => void;
  chatMessages: ChatMessage[];
  onRequestTakeback: () => void;
  onRespondTakeback: (accepted: boolean) => void;
  onOfferDraw: () => void;
  onRespondDraw: (accepted: boolean) => void;
  onResign: () => void;
  onRequestRematch: () => void;
  onLeave: () => void;
  soundEnabled: boolean;
  onToggleSound: () => void;
  botDifficulty?: BotDifficulty;
  botColor?: 'w' | 'b';
}

const initialPieceCounts: Record<string, number> = { p: 8, n: 2, b: 2, r: 2, q: 1 };
const pieceValues: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9 };

export const ActiveRoomView: React.FC<ActiveRoomViewProps> = ({
  roomState,
  gameMode,
  myRole,
  onMakeMove,
  onSendMessage,
  chatMessages,
  onRequestTakeback,
  onRespondTakeback,
  onOfferDraw,
  onRespondDraw,
  onResign,
  onRequestRematch,
  onLeave,
  soundEnabled,
  onToggleSound,
  botDifficulty = 'medium',
  botColor = 'b'
}) => {
  const { t } = useI18n();
  const [chess] = useState<Chess>(() => new Chess());
  const [, setBoardEpoch] = useState(0);
  const [isFlipped, setIsFlipped] = useState<boolean>(() => myRole === 'b');
  const [copiedCode, setCopiedCode] = useState(false);
  const [gameOverInfo, setGameOverInfo] = useState<GameOverInfo | null>(null);
  const [orbitMode, setOrbitMode] = useState(false);
  const [cameraResetToken, setCameraResetToken] = useState(0);
  const [viewPreset, setViewPreset] = useState<'hero' | 'top' | 'focus'>('hero');
  // Default closed so the board breathes; user opens history/chat when needed
  const [sideOpen, setSideOpen] = useState(false);
  const webglOk = useMemo(() => detectWebGL(), []);
  const recordedResultKey = useRef<string | null>(null);
  const announcedStart = useRef(false);
  const lastTickSecond = useRef<number | null>(null);

  useEffect(() => {
    try {
      if (roomState.fen && roomState.fen !== chess.fen()) {
        chess.load(roomState.fen);
        // chess.js mutates in place — bump so 3D board / interaction re-render with the new turn
        setBoardEpoch((n) => n + 1);
      }
    } catch (e) {
      console.warn('Sync FEN fail', e);
    }
  }, [roomState.fen, chess]);

  useEffect(() => {
    setIsFlipped(myRole === 'b');
  }, [myRole]);

  useEffect(() => {
    if (roomState.status === 'finished') {
      let reason: GameOverInfo['reason'] = 'checkmate';
      let winner: 'w' | 'b' | null = null;
      let msg = t('matchFinished');

      if (roomState.timeControl > 0 && roomState.timers[roomState.turn] <= 0) {
        reason = 'timeout';
        winner = roomState.turn === 'w' ? 'b' : 'w';
        msg = t('timeoutResult').replace('{color}', winner === 'w' ? t('white') : t('black'));
      } else if (chess.isCheckmate()) {
        winner = chess.turn() === 'w' ? 'b' : 'w';
        msg = t('checkmateResult').replace('{color}', winner === 'w' ? t('white') : t('black'));
      } else if (chess.isStalemate()) {
        reason = 'stalemate';
        msg = t('stalemateResult');
      } else if (chess.isThreefoldRepetition()) {
        reason = 'repetition';
        msg = t('repetitionResult');
      } else if (chess.isInsufficientMaterial()) {
        reason = 'insufficient';
        msg = t('insufficientResult');
      } else if (chess.isDraw()) {
        reason = '50moves';
        msg = t('fiftyMoveResult');
      }

      const info: GameOverInfo = roomState.result ?? { reason, winner, message: msg };
      setGameOverInfo(info);

      const resultKey = `${roomState.code}:${info.reason}:${info.winner ?? 'draw'}:${roomState.fen}`;
      if (recordedResultKey.current === resultKey) return;
      recordedResultKey.current = resultKey;
      if (info.winner == null) sound.draw();
      else if (gameMode === 'local' || myRole === 'spectator' || info.winner === myRole) sound.victory();
      else sound.defeat();

      if (gameMode !== 'local' && (myRole === 'w' || myRole === 'b')) {
        const myRes = info.winner === myRole ? 'win' : info.winner === null ? 'draw' : 'loss';
        ProfileService.recordGameResult(myRes);
      }
    } else {
      recordedResultKey.current = null;
      setGameOverInfo(null);
    }
  }, [roomState.status, roomState.result, roomState.code, roomState.fen, roomState.timeControl, roomState.turn, chess, myRole, gameMode, t]);

  useEffect(() => {
    if (roomState.status === 'playing' && !announcedStart.current) {
      announcedStart.current = true;
      sound.gameStart();
    }
  }, [roomState.status]);

  useEffect(() => {
    if (roomState.drawOfferFrom && roomState.drawOfferFrom !== myRole && myRole !== 'spectator') {
      sound.drawOffer();
    }
  }, [roomState.drawOfferFrom, myRole]);

  useEffect(() => {
    if (roomState.status !== 'playing' || roomState.timeControl <= 0) {
      lastTickSecond.current = null;
      return;
    }
    const secs = Math.ceil(roomState.timers[roomState.turn]);
    if (secs <= 0 || secs > 10) {
      lastTickSecond.current = null;
      return;
    }
    if (lastTickSecond.current === secs) return;
    lastTickSecond.current = secs;
    sound.tick();
  }, [roomState.status, roomState.timeControl, roomState.turn, roomState.timers]);

  useEffect(() => {
    if (gameMode === 'bot' && roomState.status === 'playing' && roomState.turn === botColor) {
      const timer = setTimeout(() => {
        const bestMove = AIService.getBestMove(chess, botDifficulty);
        if (bestMove) onMakeMove(bestMove);
      }, 500);
      return () => clearTimeout(timer);
    }
  }, [roomState.status, roomState.turn, gameMode, botColor, botDifficulty, chess, onMakeMove]);

  const computeCapturedAndAdvantage = () => {
    const board = chess.board();
    const currentCounts: Record<'w' | 'b', Record<string, number>> = {
      w: { p: 0, n: 0, b: 0, r: 0, q: 0 },
      b: { p: 0, n: 0, b: 0, r: 0, q: 0 }
    };

    let wTotalVal = 0;
    let bTotalVal = 0;

    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const p = board[r][c];
        if (p && p.type !== 'k') {
          currentCounts[p.color][p.type] = (currentCounts[p.color][p.type] || 0) + 1;
          const val = pieceValues[p.type] || 0;
          if (p.color === 'w') wTotalVal += val;
          else bTotalVal += val;
        }
      }
    }

    const whiteCaptured: string[] = [];
    Object.entries(initialPieceCounts).forEach(([pType, initialCnt]) => {
      const bHas = currentCounts.b[pType] || 0;
      for (let i = 0; i < initialCnt - bHas; i++) whiteCaptured.push(pType);
    });

    const blackCaptured: string[] = [];
    Object.entries(initialPieceCounts).forEach(([pType, initialCnt]) => {
      const wHas = currentCounts.w[pType] || 0;
      for (let i = 0; i < initialCnt - wHas; i++) blackCaptured.push(pType);
    });

    return {
      whiteCaptured,
      blackCaptured,
      wAdvantage: Math.max(0, wTotalVal - bTotalVal),
      bAdvantage: Math.max(0, bTotalVal - wTotalVal)
    };
  };

  const { whiteCaptured, blackCaptured, wAdvantage, bAdvantage } = computeCapturedAndAdvantage();

  let topPlayer: Player | null = roomState.players.b;
  let bottomPlayer: Player | null = roomState.players.w;
  let topColor: 'w' | 'b' = 'b';
  let bottomColor: 'w' | 'b' = 'w';

  if (isFlipped) {
    topPlayer = roomState.players.w;
    bottomPlayer = roomState.players.b;
    topColor = 'w';
    bottomColor = 'b';
  }

  const handleCopyCode = () => {
    navigator.clipboard.writeText(roomState.code);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const lastHistoryItem = roomState.history[roomState.history.length - 1];
  const lastMove = useMemo(
    () => (lastHistoryItem ? { from: lastHistoryItem.from, to: lastHistoryItem.to } : undefined),
    [lastHistoryItem?.from, lastHistoryItem?.to]
  );
  const isTopTurn = roomState.turn === topColor && roomState.status === 'playing';
  const isBottomTurn = roomState.turn === bottomColor && roomState.status === 'playing';

  return (
    <div className="relative h-[100dvh] w-full overflow-hidden bg-[var(--rc-page)] text-[var(--rc-text)] select-none pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]">
      {/* Full-bleed 3D stage */}
      <div className="absolute inset-0 z-0">
        {webglOk ? (
          <ChessBoard3D
            chess={chess}
            onMakeMove={onMakeMove}
            playerColor={gameMode === 'local' ? roomState.turn : myRole}
            isFlipped={isFlipped}
            isGameActive={roomState.status === 'playing'}
            lastMove={lastMove}
            orbitMode={orbitMode}
            cameraResetToken={cameraResetToken}
            viewPreset={viewPreset}
            fullBleed
            sideRailOpen={sideOpen}
          />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center p-6 bg-[radial-gradient(ellipse_at_center,#2a1c12,#0a0705)]">
            <ChessBoard
              chess={chess}
              onMakeMove={onMakeMove}
              playerColor={gameMode === 'local' ? roomState.turn : myRole}
              isFlipped={isFlipped}
              isGameActive={roomState.status === 'playing'}
              lastMove={lastMove}
            />
          </div>
        )}
        <div className="rc-stage-vignette absolute inset-0 z-[1]" />
      </div>

      {/* HUD — compact chrome; empty space passes clicks to the board */}
      <div className="rc-hud absolute inset-0 z-20 flex flex-col">
        <header className="rc-hud-hit flex items-center justify-between gap-2 px-2.5 sm:px-4 py-1.5">
          <div className="rc-hud-panel flex items-center gap-1.5 sm:gap-2 rounded-lg px-2.5 py-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400/85" />
            <span className="font-display text-[10px] sm:text-xs tracking-[0.14em] uppercase text-[var(--rc-ivory)]/90">
              {t('privateRoom')}
            </span>
            <span className="font-mono text-[var(--rc-gold)] tracking-widest text-[11px] sm:text-xs font-semibold">
              {roomState.code}
            </span>
            <button
              onClick={handleCopyCode}
              className="p-0.5 text-[var(--rc-text-muted)] hover:text-[var(--rc-ivory)] transition-colors"
              title={t('copyRoomCode')}
            >
              {copiedCode ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <div className="rc-hud-panel rounded-lg px-1 py-0.5 flex items-center gap-0.5">
              <div className="hidden sm:block">
                <LanguageSelector />
              </div>
              <ThemeToggle />
            </div>
            {roomState.spectators.length > 0 && (
              <div className="rc-hud-panel hidden sm:flex items-center gap-1 rounded-lg px-2 py-1 text-[10px] text-[var(--rc-text-muted)]">
                <Eye className="w-3 h-3 text-[var(--rc-gold)]" />
                <span className="font-bold text-[var(--rc-ivory)]">{roomState.spectators.length}</span>
              </div>
            )}
            <div className="rc-hud-panel rounded-lg px-2 py-1 font-display text-[9px] sm:text-[10px] tracking-[0.08em] sm:tracking-[0.12em] uppercase text-[var(--rc-gold)]">
              <span className="sm:hidden">
                {myRole === 'w' ? t('white') : myRole === 'b' ? t('black') : t('roleSpectator')}
              </span>
              <span className="hidden sm:inline">
                {myRole === 'w' ? t('roleWhite') : myRole === 'b' ? t('roleBlack') : t('roleSpectator')}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setSideOpen((v) => !v)}
              className="rc-hud-panel rounded-lg p-1.5 text-[var(--rc-text-muted)] hover:text-[var(--rc-ivory)]"
              title="Sidebar"
            >
              {sideOpen ? <PanelRightClose className="w-3.5 h-3.5" /> : <PanelRightOpen className="w-3.5 h-3.5" />}
            </button>
          </div>
        </header>

        {/* Alerts */}
        {roomState.disconnectedColor && roomState.status === 'playing' && (
          <div className="rc-hud-hit mx-3 sm:mx-5 mb-2 rc-hud-panel rounded-xl px-4 py-2 text-amber-200 text-xs font-semibold flex items-center justify-center gap-2">
            <ShieldAlert className="w-4 h-4 shrink-0" />
            <span>{t('disconnectedAlert').replace('{color}', roomState.disconnectedColor === 'w' ? t('white') : t('black'))}</span>
          </div>
        )}

        {roomState.takebackRequestFrom && roomState.takebackRequestFrom !== myRole && myRole !== 'spectator' && (
          <div className="rc-hud-hit mx-3 sm:mx-5 mb-2 rc-hud-panel rounded-xl px-4 py-2 text-[var(--rc-ivory)] text-xs font-bold flex items-center justify-center gap-3 border-[var(--rc-gold)]/40">
            <span>{t('opponentTakeback')}</span>
            <div className="flex items-center gap-2">
              <button onClick={() => onRespondTakeback(true)} className="px-3 py-1 bg-[var(--rc-gold)] text-[#1a1008] rounded-lg text-xs">
                {t('accept')}
              </button>
              <button onClick={() => onRespondTakeback(false)} className="px-3 py-1 bg-black/40 text-[var(--rc-ivory)] rounded-lg text-xs border border-[var(--rc-border)]">
                {t('decline')}
              </button>
            </div>
          </div>
        )}

        {roomState.drawOfferFrom && roomState.drawOfferFrom !== myRole && myRole !== 'spectator' && (
          <div className="rc-hud-hit mx-3 sm:mx-5 mb-2 rc-hud-panel rounded-xl px-4 py-2 text-[var(--rc-ivory)] text-xs font-bold flex items-center justify-center gap-3">
            <span>{t('opponentDraw')}</span>
            <div className="flex items-center gap-2">
              <button onClick={() => onRespondDraw(true)} className="px-3 py-1 bg-[var(--rc-gold)] text-[#1a1008] rounded-lg text-xs">
                {t('acceptDraw')}
              </button>
              <button onClick={() => onRespondDraw(false)} className="px-3 py-1 bg-black/40 rounded-lg text-xs border border-[var(--rc-border)]">
                {t('continueGame')}
              </button>
            </div>
          </div>
        )}

        {/* Stage chrome: opponent top · local + dock bottom · rail as overlay drawer */}
        <div className="flex-1 relative min-h-0 flex flex-col pointer-events-none">
          <div className="rc-hud-hit self-start max-w-[min(100%,20rem)] sm:max-w-sm mx-2.5 sm:mx-4 mt-0.5">
            <PlayerCard
              player={topPlayer}
              color={topColor}
              roleLabel={topColor === 'w' ? t('white') : t('black')}
              isTurn={isTopTurn}
              timerSeconds={roomState.timers[topColor]}
              timeControlMinutes={roomState.timeControl}
              scoreAdvantage={topColor === 'w' ? wAdvantage : bAdvantage}
              capturedPiecesComponent={
                <CapturedPieces
                  captured={topColor === 'w' ? whiteCaptured : blackCaptured}
                  capturedColor={topColor === 'w' ? 'b' : 'w'}
                  scoreAdvantage={topColor === 'w' ? wAdvantage : bAdvantage}
                />
              }
            />
          </div>

          <div className="flex-1" />

          <div className="rc-hud-hit self-start max-w-[min(100%,20rem)] sm:max-w-sm mx-2.5 sm:mx-4 mb-1.5 space-y-1.5">
            <PlayerCard
              player={bottomPlayer}
              color={bottomColor}
              roleLabel={bottomColor === 'w' ? t('white') : t('black')}
              isTurn={isBottomTurn}
              timerSeconds={roomState.timers[bottomColor]}
              timeControlMinutes={roomState.timeControl}
              scoreAdvantage={bottomColor === 'w' ? wAdvantage : bAdvantage}
              capturedPiecesComponent={
                <CapturedPieces
                  captured={bottomColor === 'w' ? whiteCaptured : blackCaptured}
                  capturedColor={bottomColor === 'w' ? 'b' : 'w'}
                  scoreAdvantage={bottomColor === 'w' ? wAdvantage : bAdvantage}
                />
              }
            />
            <ControlsPanel
              onTakeback={onRequestTakeback}
              onDraw={onOfferDraw}
              onResign={onResign}
              onFlipBoard={() => setIsFlipped(!isFlipped)}
              onLeave={onLeave}
              soundEnabled={soundEnabled}
              onToggleSound={onToggleSound}
              gameStatus={roomState.status}
              orbitMode={orbitMode}
              onToggleOrbit={() => setOrbitMode((v) => !v)}
              onResetCamera={() => {
                setViewPreset('hero');
                setCameraResetToken((n) => n + 1);
              }}
              onTopCamera={() => {
                setViewPreset('top');
                setCameraResetToken((n) => n + 1);
              }}
              onFocusCamera={() => {
                setViewPreset('focus');
                setCameraResetToken((n) => n + 1);
              }}
              show3dControls={webglOk}
            />
          </div>

          {/* Overlay drawer — does not steal layout width from the board */}
          <aside
            className={`rc-hud-hit absolute inset-y-0 right-0 z-30 w-[min(100%,288px)] p-2.5 transition-transform duration-300 ${
              sideOpen ? 'translate-x-0' : 'translate-x-full pointer-events-none'
            }`}
          >
            <div className="h-full flex flex-col gap-2">
              <button
                type="button"
                onClick={() => setSideOpen(false)}
                className="self-end rc-hud-panel rounded-lg p-1.5 text-[var(--rc-text-muted)] hover:text-[var(--rc-ivory)]"
              >
                <PanelRightClose className="w-3.5 h-3.5" />
              </button>

              {roomState.status === 'waiting' && (
                <div className="rc-hud-panel rounded-xl p-3 text-center">
                  <Users className="w-7 h-7 text-[var(--rc-gold)] mx-auto mb-1.5 animate-pulse" />
                  <h3 className="font-display text-xs tracking-wide text-[var(--rc-ivory)] mb-1">
                    {t('waitingSecondPlayer')}
                  </h3>
                  <p className="text-[10px] text-[var(--rc-text-muted)] mb-2 leading-relaxed">
                    {t('shareRoomCode').replace('{code}', roomState.code)}
                  </p>
                  <button
                    onClick={handleCopyCode}
                    className="w-full flex items-center justify-center gap-2 py-1.5 px-3 bg-[var(--rc-bronze)]/70 hover:bg-[var(--rc-bronze)] font-semibold text-[var(--rc-ivory)] rounded-lg text-[11px] border border-[var(--rc-gold)]/30"
                  >
                    {copiedCode ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{t('copyMatchCode')}</span>
                  </button>
                </div>
              )}
              <div className="flex-1 min-h-[140px]">
                <MoveHistory history={roomState.history} pgn={roomState.pgn} />
              </div>
              <div className="flex-1 min-h-[150px]">
                <ChatPanel
                  messages={chatMessages}
                  onSendMessage={onSendMessage}
                  currentUser={
                    myRole === 'w'
                      ? roomState.players.w?.name || t('white')
                      : myRole === 'b'
                        ? roomState.players.b?.name || t('black')
                        : t('roleSpectator')
                  }
                />
              </div>
            </div>
          </aside>
        </div>
      </div>

      {gameOverInfo && (
        <GameOverModal
          info={gameOverInfo}
          playerColor={gameMode === 'local' ? 'spectator' : myRole}
          onRematch={onRequestRematch}
          onLeave={onLeave}
          pgn={chess.pgn()}
        />
      )}
    </div>
  );
};

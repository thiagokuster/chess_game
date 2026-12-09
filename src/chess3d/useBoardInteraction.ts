import { useEffect, useMemo, useState } from 'react';
import { Chess, Square } from 'chess.js';
import { PieceColor } from '../types/chess';
import { FILES, RANKS } from './coords';
import { sound } from '../services/soundService';

export interface PromotionState {
  from: string;
  to: string;
  color: PieceColor;
}

interface Options {
  chess: Chess;
  onMakeMove: (move: { from: string; to: string; promotion?: string }) => void;
  playerColor: 'w' | 'b' | 'spectator';
  isGameActive: boolean;
}

export function useBoardInteraction({
  chess,
  onMakeMove,
  playerColor,
  isGameActive
}: Options) {
  const [selectedSquare, setSelectedSquare] = useState<Square | null>(null);
  const [promotionState, setPromotionState] = useState<PromotionState | null>(null);

  const board = chess.board();
  const turnColor = chess.turn();
  const fen = chess.fen();

  useEffect(() => {
    setSelectedSquare(null);
    setPromotionState(null);
  }, [fen, playerColor]);

  const kingInCheckSquare = useMemo(() => {
    if (!chess.isCheck()) return null;
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const p = board[r][c];
        if (p && p.type === 'k' && p.color === turnColor) {
          return `${FILES[c]}${8 - r}`;
        }
      }
    }
    return null;
  }, [board, chess, turnColor]);

  const legalMoves = useMemo(
    () => (selectedSquare ? chess.moves({ square: selectedSquare, verbose: true }) : []),
    [chess, selectedSquare, fen]
  );
  const legalTargetSquares = useMemo(
    () => new Set(legalMoves.map((m) => m.to)),
    [legalMoves]
  );

  const canControlTurn =
    isGameActive && playerColor !== 'spectator' && playerColor === turnColor;

  const trySelect = (square: Square) => {
    if (!canControlTurn || promotionState) return false;
    const colIdx = square.charCodeAt(0) - 97;
    const rowIdx = 8 - Number(square[1]);
    const clickedPiece = board[rowIdx]?.[colIdx];
    if (clickedPiece && clickedPiece.color === turnColor) {
      setSelectedSquare(square);
      return true;
    }
    return false;
  };

  /** Commit a move from→to using chess.js legal list (supports double pawn push). */
  const tryMove = (from: Square, to: Square): boolean => {
    if (!canControlTurn || promotionState) return false;
    const movesNow = chess.moves({ square: from, verbose: true });
    const matchMoves = movesNow.filter((m) => m.to === to);
    if (matchMoves.length === 0) {
      if (from !== to) sound.illegal();
      return false;
    }

    if (matchMoves.some((m) => m.promotion)) {
      const colIdx = FILES.indexOf(from[0] as (typeof FILES)[number]);
      const rowIdx = 8 - Number(from[1]);
      const activePiece = board[rowIdx][colIdx];
      setSelectedSquare(from);
      setPromotionState({
        from,
        to,
        color: activePiece ? activePiece.color : turnColor
      });
      return true;
    }

    onMakeMove({ from, to });
    setSelectedSquare(null);
    return true;
  };

  const handleSquarePointer = (square: Square) => {
    if (!canControlTurn || promotionState) return;

    // Prefer switching to another own piece over anything else
    const colIdx = square.charCodeAt(0) - 97;
    const rowIdx = 8 - Number(square[1]);
    const pieceThere = board[rowIdx]?.[colIdx];
    if (pieceThere && pieceThere.color === turnColor) {
      trySelect(square);
      return;
    }

    if (selectedSquare && legalTargetSquares.has(square)) {
      tryMove(selectedSquare, square);
      return;
    }

    setSelectedSquare(null);
  };

  const executePromotion = (chosenPiece: 'q' | 'r' | 'b' | 'n') => {
    if (!promotionState) return;
    onMakeMove({
      from: promotionState.from,
      to: promotionState.to,
      promotion: chosenPiece
    });
    setPromotionState(null);
    setSelectedSquare(null);
  };

  const cancelPromotion = () => setPromotionState(null);

  return {
    board,
    turnColor,
    selectedSquare,
    setSelectedSquare,
    promotionState,
    kingInCheckSquare,
    legalTargetSquares,
    handleSquarePointer,
    trySelect,
    tryMove,
    canControlTurn,
    executePromotion,
    cancelPromotion,
    FILES,
    RANKS
  };
}

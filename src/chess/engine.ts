export type Color = 'w' | 'b';
export type PieceType = 'p' | 'n' | 'b' | 'r' | 'q' | 'k';
export type PromotionPieceType = 'q' | 'r' | 'b' | 'n';
export type WeaponType = 'sword' | 'hammer' | 'lightning';
export type AIDifficulty = 'novice' | 'tactician' | 'champion';

export interface Piece {
  id: string;
  type: PieceType;
  color: Color;
}

export interface SquareCoord {
  row: number; // 0 = rank 8 (black back rank), 7 = rank 1 (white back rank)
  col: number; // 0 = file 'a', 7 = file 'h'
}

export interface ChessMove {
  from: SquareCoord;
  to: SquareCoord;
  piece: Piece;
  captured?: Piece;
  capturedSquare?: SquareCoord;
  promotion?: PromotionPieceType;
  isEnPassant?: boolean;
  isCastle?: 'k' | 'q';
  rookFrom?: SquareCoord;
  rookTo?: SquareCoord;
  san: string;
}

export interface CastlingRights {
  wK: boolean;
  wQ: boolean;
  bK: boolean;
  bQ: boolean;
}

export type GameStatus =
  | 'playing'
  | 'check'
  | 'checkmate'
  | 'stalemate'
  | 'draw_repetition'
  | 'draw_fifty'
  | 'draw_insufficient';

export interface GameState {
  board: (Piece | null)[][];
  turn: Color;
  castling: CastlingRights;
  enPassantTarget: SquareCoord | null;
  halfMoveClock: number;
  fullMoveNumber: number;
  history: ChessMove[];
  positionCounts: Record<string, number>;
  capturedByWhite: Piece[];
  capturedByBlack: Piece[];
  status: GameStatus;
  winner: Color | null;
  inCheckColor: Color | null;
}

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] as const;
const PIECE_NAMES_SAN: Record<PieceType, string> = {
  p: '',
  n: 'N',
  b: 'B',
  r: 'R',
  q: 'Q',
  k: 'K',
};

export const PIECE_VALUES: Record<PieceType, number> = {
  p: 100,
  n: 320,
  b: 330,
  r: 500,
  q: 900,
  k: 20000,
};

export function getPieceWeapon(type: PieceType): WeaponType {
  switch (type) {
    case 'p':
    case 'k':
      return 'sword';
    case 'r':
    case 'n':
      return 'hammer';
    case 'b':
    case 'q':
      return 'lightning';
  }
}

export function getPieceDisplayName(type: PieceType): string {
  switch (type) {
    case 'p':
      return 'Legionary';
    case 'n':
      return 'Charger';
    case 'b':
      return 'Storm Prelate';
    case 'r':
      return 'Siege Warden';
    case 'q':
      return 'Arcane Sovereign';
    case 'k':
      return 'Imperator';
  }
}

export function getWeaponDisplayName(weapon: WeaponType): string {
  switch (weapon) {
    case 'sword':
      return 'Gladius Blade';
    case 'hammer':
      return 'War Hammer';
    case 'lightning':
      return 'Lightning Summon';
  }
}

export function squareToAlgebraic(sq: SquareCoord): string {
  return `${FILES[sq.col]}${8 - sq.row}`;
}

export function algebraicToSquare(alg: string): SquareCoord {
  const col = FILES.indexOf(alg[0] as (typeof FILES)[number]);
  const rank = Number(alg[1]);
  return { row: 8 - rank, col };
}

export function isInsideBoard(row: number, col: number): boolean {
  return row >= 0 && row < 8 && col >= 0 && col < 8;
}

export function cloneBoard(board: (Piece | null)[][]): (Piece | null)[][] {
  return board.map((r) => r.map((p) => (p ? { ...p } : null)));
}

export function createInitialBoard(): (Piece | null)[][] {
  const board: (Piece | null)[][] = Array.from({ length: 8 }, () =>
    Array<Piece | null>(8).fill(null)
  );
  const backRank: PieceType[] = ['r', 'n', 'b', 'q', 'k', 'b', 'n', 'r'];

  for (let col = 0; col < 8; col++) {
    board[0][col] = { id: `b_${backRank[col]}_${col}`, type: backRank[col], color: 'b' };
    board[1][col] = { id: `b_p_${col}`, type: 'p', color: 'b' };
    board[6][col] = { id: `w_p_${col}`, type: 'p', color: 'w' };
    board[7][col] = { id: `w_${backRank[col]}_${col}`, type: backRank[col], color: 'w' };
  }
  return board;
}

export function computePositionKey(
  board: (Piece | null)[][],
  turn: Color,
  castling: CastlingRights,
  enPassantTarget: SquareCoord | null
): string {
  let rows = '';
  for (let r = 0; r < 8; r++) {
    let empty = 0;
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (!p) {
        empty++;
      } else {
        if (empty > 0) {
          rows += String(empty);
          empty = 0;
        }
        rows += p.color === 'w' ? p.type.toUpperCase() : p.type;
      }
    }
    if (empty > 0) rows += String(empty);
    if (r < 7) rows += '/';
  }
  const castleStr =
    (castling.wK ? 'K' : '') +
    (castling.wQ ? 'Q' : '') +
    (castling.bK ? 'k' : '') +
    (castling.bQ ? 'q' : '');
  const epStr = enPassantTarget ? squareToAlgebraic(enPassantTarget) : '-';
  return `${rows} ${turn} ${castleStr || '-'} ${epStr}`;
}

export function createInitialGameState(): GameState {
  const board = createInitialBoard();
  const castling: CastlingRights = { wK: true, wQ: true, bK: true, bQ: true };
  const key = computePositionKey(board, 'w', castling, null);
  return {
    board,
    turn: 'w',
    castling,
    enPassantTarget: null,
    halfMoveClock: 0,
    fullMoveNumber: 1,
    history: [],
    positionCounts: { [key]: 1 },
    capturedByWhite: [],
    capturedByBlack: [],
    status: 'playing',
    winner: null,
    inCheckColor: null,
  };
}

export function findKingSquare(board: (Piece | null)[][], color: Color): SquareCoord | null {
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (p && p.color === color && p.type === 'k') {
        return { row: r, col: c };
      }
    }
  }
  return null;
}

export function isSquareAttackedBy(
  board: (Piece | null)[][],
  target: SquareCoord,
  attackerColor: Color
): boolean {
  const { row, col } = target;

  // Pawn attacks
  const pawnDir = attackerColor === 'w' ? 1 : -1;
  for (const dc of [-1, 1]) {
    const pr = row + pawnDir;
    const pc = col + dc;
    if (isInsideBoard(pr, pc)) {
      const p = board[pr][pc];
      if (p && p.color === attackerColor && p.type === 'p') return true;
    }
  }

  // Knight attacks
  const knightOffsets = [
    [-2, -1], [-2, 1], [-1, -2], [-1, 2],
    [1, -2], [1, 2], [2, -1], [2, 1],
  ];
  for (const [dr, dc] of knightOffsets) {
    const nr = row + dr;
    const nc = col + dc;
    if (isInsideBoard(nr, nc)) {
      const p = board[nr][nc];
      if (p && p.color === attackerColor && p.type === 'n') return true;
    }
  }

  // King attacks
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (dr === 0 && dc === 0) continue;
      const kr = row + dr;
      const kc = col + dc;
      if (isInsideBoard(kr, kc)) {
        const p = board[kr][kc];
        if (p && p.color === attackerColor && p.type === 'k') return true;
      }
    }
  }

  // Orthogonal rays (Rook / Queen)
  const orthoDirs = [
    [-1, 0], [1, 0], [0, -1], [0, 1],
  ];
  for (const [dr, dc] of orthoDirs) {
    let r = row + dr;
    let c = col + dc;
    while (isInsideBoard(r, c)) {
      const p = board[r][c];
      if (p) {
        if (p.color === attackerColor && (p.type === 'r' || p.type === 'q')) {
          return true;
        }
        break;
      }
      r += dr;
      c += dc;
    }
  }

  // Diagonal rays (Bishop / Queen)
  const diagDirs = [
    [-1, -1], [-1, 1], [1, -1], [1, 1],
  ];
  for (const [dr, dc] of diagDirs) {
    let r = row + dr;
    let c = col + dc;
    while (isInsideBoard(r, c)) {
      const p = board[r][c];
      if (p) {
        if (p.color === attackerColor && (p.type === 'b' || p.type === 'q')) {
          return true;
        }
        break;
      }
      r += dr;
      c += dc;
    }
  }

  return false;
}

export function isKingInCheck(board: (Piece | null)[][], color: Color): boolean {
  const kingSq = findKingSquare(board, color);
  if (!kingSq) return false;
  const enemy: Color = color === 'w' ? 'b' : 'w';
  return isSquareAttackedBy(board, kingSq, enemy);
}

interface RawMove {
  from: SquareCoord;
  to: SquareCoord;
  piece: Piece;
  captured?: Piece;
  capturedSquare?: SquareCoord;
  promotion?: PromotionPieceType;
  isEnPassant?: boolean;
  isCastle?: 'k' | 'q';
  rookFrom?: SquareCoord;
  rookTo?: SquareCoord;
}

function generatePseudoMovesForSquare(
  state: GameState,
  from: SquareCoord
): RawMove[] {
  const piece = state.board[from.row][from.col];
  if (!piece) return [];

  const moves: RawMove[] = [];
  const enemy: Color = piece.color === 'w' ? 'b' : 'w';

  if (piece.type === 'p') {
    const dir = piece.color === 'w' ? -1 : 1;
    const startRow = piece.color === 'w' ? 6 : 1;
    const promoRow = piece.color === 'w' ? 0 : 7;

    const pushRow = from.row + dir;
    if (isInsideBoard(pushRow, from.col) && !state.board[pushRow][from.col]) {
      if (pushRow === promoRow) {
        for (const promo of ['q', 'r', 'b', 'n'] as PromotionPieceType[]) {
          moves.push({ from, to: { row: pushRow, col: from.col }, piece, promotion: promo });
        }
      } else {
        moves.push({ from, to: { row: pushRow, col: from.col }, piece });
        const doubleRow = from.row + dir * 2;
        if (from.row === startRow && !state.board[doubleRow][from.col]) {
          moves.push({ from, to: { row: doubleRow, col: from.col }, piece });
        }
      }
    }

    for (const dc of [-1, 1]) {
      const capCol = from.col + dc;
      if (!isInsideBoard(pushRow, capCol)) continue;
      const targetPiece = state.board[pushRow][capCol];
      if (targetPiece && targetPiece.color === enemy) {
        if (pushRow === promoRow) {
          for (const promo of ['q', 'r', 'b', 'n'] as PromotionPieceType[]) {
            moves.push({
              from,
              to: { row: pushRow, col: capCol },
              piece,
              captured: targetPiece,
              capturedSquare: { row: pushRow, col: capCol },
              promotion: promo,
            });
          }
        } else {
          moves.push({
            from,
            to: { row: pushRow, col: capCol },
            piece,
            captured: targetPiece,
            capturedSquare: { row: pushRow, col: capCol },
          });
        }
      } else if (
        state.enPassantTarget &&
        state.enPassantTarget.row === pushRow &&
        state.enPassantTarget.col === capCol
      ) {
        const epVictim = state.board[from.row][capCol];
        if (epVictim && epVictim.color === enemy && epVictim.type === 'p') {
          moves.push({
            from,
            to: { row: pushRow, col: capCol },
            piece,
            captured: epVictim,
            capturedSquare: { row: from.row, col: capCol },
            isEnPassant: true,
          });
        }
      }
    }
  } else if (piece.type === 'n') {
    const offsets = [
      [-2, -1], [-2, 1], [-1, -2], [-1, 2],
      [1, -2], [1, 2], [2, -1], [2, 1],
    ];
    for (const [dr, dc] of offsets) {
      const r = from.row + dr;
      const c = from.col + dc;
      if (!isInsideBoard(r, c)) continue;
      const target = state.board[r][c];
      if (!target) {
        moves.push({ from, to: { row: r, col: c }, piece });
      } else if (target.color === enemy) {
        moves.push({
          from,
          to: { row: r, col: c },
          piece,
          captured: target,
          capturedSquare: { row: r, col: c },
        });
      }
    }
  } else if (piece.type === 'b' || piece.type === 'r' || piece.type === 'q') {
    const dirs: [number, number][] = [];
    if (piece.type === 'b' || piece.type === 'q') {
      dirs.push([-1, -1], [-1, 1], [1, -1], [1, 1]);
    }
    if (piece.type === 'r' || piece.type === 'q') {
      dirs.push([-1, 0], [1, 0], [0, -1], [0, 1]);
    }
    for (const [dr, dc] of dirs) {
      let r = from.row + dr;
      let c = from.col + dc;
      while (isInsideBoard(r, c)) {
        const target = state.board[r][c];
        if (!target) {
          moves.push({ from, to: { row: r, col: c }, piece });
        } else {
          if (target.color === enemy) {
            moves.push({
              from,
              to: { row: r, col: c },
              piece,
              captured: target,
              capturedSquare: { row: r, col: c },
            });
          }
          break;
        }
        r += dr;
        c += dc;
      }
    }
  } else if (piece.type === 'k') {
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (dr === 0 && dc === 0) continue;
        const r = from.row + dr;
        const c = from.col + dc;
        if (!isInsideBoard(r, c)) continue;
        const target = state.board[r][c];
        if (!target) {
          moves.push({ from, to: { row: r, col: c }, piece });
        } else if (target.color === enemy) {
          moves.push({
            from,
            to: { row: r, col: c },
            piece,
            captured: target,
            capturedSquare: { row: r, col: c },
          });
        }
      }
    }

    // Castling
    const homeRow = piece.color === 'w' ? 7 : 0;
    if (from.row === homeRow && from.col === 4 && !isKingInCheck(state.board, piece.color)) {
      const canKingSide = piece.color === 'w' ? state.castling.wK : state.castling.bK;
      const canQueenSide = piece.color === 'w' ? state.castling.wQ : state.castling.bQ;

      if (
        canKingSide &&
        !state.board[homeRow][5] &&
        !state.board[homeRow][6] &&
        state.board[homeRow][7]?.type === 'r' &&
        state.board[homeRow][7]?.color === piece.color &&
        !isSquareAttackedBy(state.board, { row: homeRow, col: 5 }, enemy) &&
        !isSquareAttackedBy(state.board, { row: homeRow, col: 6 }, enemy)
      ) {
        moves.push({
          from,
          to: { row: homeRow, col: 6 },
          piece,
          isCastle: 'k',
          rookFrom: { row: homeRow, col: 7 },
          rookTo: { row: homeRow, col: 5 },
        });
      }

      if (
        canQueenSide &&
        !state.board[homeRow][3] &&
        !state.board[homeRow][2] &&
        !state.board[homeRow][1] &&
        state.board[homeRow][0]?.type === 'r' &&
        state.board[homeRow][0]?.color === piece.color &&
        !isSquareAttackedBy(state.board, { row: homeRow, col: 3 }, enemy) &&
        !isSquareAttackedBy(state.board, { row: homeRow, col: 2 }, enemy)
      ) {
        moves.push({
          from,
          to: { row: homeRow, col: 2 },
          piece,
          isCastle: 'q',
          rookFrom: { row: homeRow, col: 0 },
          rookTo: { row: homeRow, col: 3 },
        });
      }
    }
  }

  return moves;
}

function applyRawMoveToBoard(board: (Piece | null)[][], move: RawMove): (Piece | null)[][] {
  const next = cloneBoard(board);
  next[move.from.row][move.from.col] = null;

  if (move.isEnPassant && move.capturedSquare) {
    next[move.capturedSquare.row][move.capturedSquare.col] = null;
  }

  if (move.isCastle && move.rookFrom && move.rookTo) {
    const rook = next[move.rookFrom.row][move.rookFrom.col];
    next[move.rookFrom.row][move.rookFrom.col] = null;
    next[move.rookTo.row][move.rookTo.col] = rook;
  }

  const movedPiece: Piece = move.promotion
    ? { id: move.piece.id, type: move.promotion, color: move.piece.color }
    : { ...move.piece };
  next[move.to.row][move.to.col] = movedPiece;
  return next;
}

function getAllLegalRawMoves(state: GameState, color: Color = state.turn): RawMove[] {
  const legal: RawMove[] = [];
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = state.board[r][c];
      if (!p || p.color !== color) continue;
      const pseudo = generatePseudoMovesForSquare(state, { row: r, col: c });
      for (const m of pseudo) {
        const nextBoard = applyRawMoveToBoard(state.board, m);
        if (!isKingInCheck(nextBoard, color)) {
          legal.push(m);
        }
      }
    }
  }
  return legal;
}

function formatSAN(
  state: GameState,
  move: RawMove,
  allLegal: RawMove[],
  nextBoard: (Piece | null)[][],
  opponentMovesCount: number,
  opponentInCheck: boolean
): string {
  if (move.isCastle === 'k') {
    const suffix = opponentInCheck ? (opponentMovesCount === 0 ? '#' : '+') : '';
    return `O-O${suffix}`;
  }
  if (move.isCastle === 'q') {
    const suffix = opponentInCheck ? (opponentMovesCount === 0 ? '#' : '+') : '';
    return `O-O-O${suffix}`;
  }

  let san = '';
  if (move.piece.type === 'p') {
    if (move.captured) {
      san += `${FILES[move.from.col]}x`;
    }
    san += squareToAlgebraic(move.to);
    if (move.promotion) {
      san += `=${move.promotion.toUpperCase()}`;
    }
  } else {
    san += PIECE_NAMES_SAN[move.piece.type];
    const ambiguous = allLegal.filter(
      (other) =>
        other.piece.type === move.piece.type &&
        other.to.row === move.to.row &&
        other.to.col === move.to.col &&
        (other.from.row !== move.from.row || other.from.col !== move.from.col)
    );
    if (ambiguous.length > 0) {
      const sameCol = ambiguous.some((o) => o.from.col === move.from.col);
      const sameRow = ambiguous.some((o) => o.from.row === move.from.row);
      if (!sameCol) {
        san += FILES[move.from.col];
      } else if (!sameRow) {
        san += String(8 - move.from.row);
      } else {
        san += squareToAlgebraic(move.from);
      }
    }
    if (move.captured) san += 'x';
    san += squareToAlgebraic(move.to);
  }

  if (opponentInCheck) {
    san += opponentMovesCount === 0 ? '#' : '+';
  }
  return san;
}

function hasInsufficientMaterial(board: (Piece | null)[][]): boolean {
  const pieces: { type: PieceType; color: Color; squareColor: number }[] = [];
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (p && p.type !== 'k') {
        pieces.push({ type: p.type, color: p.color, squareColor: (r + c) % 2 });
      }
    }
  }
  if (pieces.length === 0) return true;
  if (pieces.length === 1 && (pieces[0].type === 'n' || pieces[0].type === 'b')) return true;
  if (
    pieces.length === 2 &&
    pieces[0].type === 'b' &&
    pieces[1].type === 'b' &&
    pieces[0].squareColor === pieces[1].squareColor
  ) {
    return true;
  }
  return false;
}

export function getLegalMovesForSquare(state: GameState, from: SquareCoord): ChessMove[] {
  if (
    state.status === 'checkmate' ||
    state.status === 'stalemate' ||
    state.status === 'draw_repetition' ||
    state.status === 'draw_fifty' ||
    state.status === 'draw_insufficient'
  ) {
    return [];
  }
  const piece = state.board[from.row]?.[from.col];
  if (!piece || piece.color !== state.turn) return [];

  const allLegal = getAllLegalRawMoves(state, state.turn);
  return allLegal
    .filter((m) => m.from.row === from.row && m.from.col === from.col)
    .map((m) => ({
      ...m,
      san: `${PIECE_NAMES_SAN[m.piece.type]}${squareToAlgebraic(m.to)}`,
    }));
}

export function getAllLegalMoves(state: GameState): ChessMove[] {
  if (
    state.status !== 'playing' &&
    state.status !== 'check'
  ) {
    return [];
  }
  return getAllLegalRawMoves(state, state.turn).map((m) => ({
    ...m,
    san: `${PIECE_NAMES_SAN[m.piece.type]}${squareToAlgebraic(m.to)}`,
  }));
}

export function makeMove(
  state: GameState,
  from: SquareCoord,
  to: SquareCoord,
  promotion?: PromotionPieceType
): { nextState: GameState; move: ChessMove } | null {
  if (state.status !== 'playing' && state.status !== 'check') return null;

  const allLegal = getAllLegalRawMoves(state, state.turn);
  const matching = allLegal.filter(
    (m) => m.from.row === from.row && m.from.col === from.col && m.to.row === to.row && m.to.col === to.col
  );
  if (matching.length === 0) return null;

  let chosen = matching[0];
  if (matching.length > 1) {
    const promo = promotion ?? 'q';
    chosen = matching.find((m) => m.promotion === promo) ?? matching[0];
  }

  const nextBoard = applyRawMoveToBoard(state.board, chosen);
  const nextTurn: Color = state.turn === 'w' ? 'b' : 'w';

  const nextCastling: CastlingRights = { ...state.castling };
  if (chosen.piece.type === 'k') {
    if (chosen.piece.color === 'w') {
      nextCastling.wK = false;
      nextCastling.wQ = false;
    } else {
      nextCastling.bK = false;
      nextCastling.bQ = false;
    }
  }
  if (chosen.piece.type === 'r') {
    if (chosen.from.row === 7 && chosen.from.col === 0) nextCastling.wQ = false;
    if (chosen.from.row === 7 && chosen.from.col === 7) nextCastling.wK = false;
    if (chosen.from.row === 0 && chosen.from.col === 0) nextCastling.bQ = false;
    if (chosen.from.row === 0 && chosen.from.col === 7) nextCastling.bK = false;
  }
  if (chosen.capturedSquare) {
    if (chosen.capturedSquare.row === 7 && chosen.capturedSquare.col === 0) nextCastling.wQ = false;
    if (chosen.capturedSquare.row === 7 && chosen.capturedSquare.col === 7) nextCastling.wK = false;
    if (chosen.capturedSquare.row === 0 && chosen.capturedSquare.col === 0) nextCastling.bQ = false;
    if (chosen.capturedSquare.row === 0 && chosen.capturedSquare.col === 7) nextCastling.bK = false;
  }

  let nextEnPassant: SquareCoord | null = null;
  if (chosen.piece.type === 'p' && Math.abs(chosen.to.row - chosen.from.row) === 2) {
    nextEnPassant = {
      row: (chosen.from.row + chosen.to.row) / 2,
      col: chosen.from.col,
    };
  }

  const nextHalfMove =
    chosen.piece.type === 'p' || chosen.captured ? 0 : state.halfMoveClock + 1;
  const nextFullMove =
    state.turn === 'b' ? state.fullMoveNumber + 1 : state.fullMoveNumber;

  const capturedByWhite = [...state.capturedByWhite];
  const capturedByBlack = [...state.capturedByBlack];
  if (chosen.captured) {
    if (state.turn === 'w') capturedByWhite.push(chosen.captured);
    else capturedByBlack.push(chosen.captured);
  }

  const posKey = computePositionKey(nextBoard, nextTurn, nextCastling, nextEnPassant);
  const nextPositionCounts = {
    ...state.positionCounts,
    [posKey]: (state.positionCounts[posKey] ?? 0) + 1,
  };

  const tempState: GameState = {
    board: nextBoard,
    turn: nextTurn,
    castling: nextCastling,
    enPassantTarget: nextEnPassant,
    halfMoveClock: nextHalfMove,
    fullMoveNumber: nextFullMove,
    history: state.history,
    positionCounts: nextPositionCounts,
    capturedByWhite,
    capturedByBlack,
    status: 'playing',
    winner: null,
    inCheckColor: null,
  };

  const opponentLegal = getAllLegalRawMoves(tempState, nextTurn);
  const opponentInCheck = isKingInCheck(nextBoard, nextTurn);

  let status: GameStatus = 'playing';
  let winner: Color | null = null;
  if (opponentLegal.length === 0) {
    if (opponentInCheck) {
      status = 'checkmate';
      winner = state.turn;
    } else {
      status = 'stalemate';
    }
  } else if (nextPositionCounts[posKey] >= 3) {
    status = 'draw_repetition';
  } else if (nextHalfMove >= 100) {
    status = 'draw_fifty';
  } else if (hasInsufficientMaterial(nextBoard)) {
    status = 'draw_insufficient';
  } else if (opponentInCheck) {
    status = 'check';
  }

  const san = formatSAN(
    state,
    chosen,
    allLegal,
    nextBoard,
    opponentLegal.length,
    opponentInCheck
  );

  const fullMove: ChessMove = {
    ...chosen,
    san,
  };

  const nextState: GameState = {
    ...tempState,
    history: [...state.history, fullMove],
    status,
    winner,
    inCheckColor: opponentInCheck ? nextTurn : null,
  };

  return { nextState, move: fullMove };
}

// Piece-Square Tables (from White's perspective, row 0 = rank 8)
const PST_PAWN = [
  [0, 0, 0, 0, 0, 0, 0, 0],
  [50, 50, 50, 50, 50, 50, 50, 50],
  [10, 10, 20, 30, 30, 20, 10, 10],
  [5, 5, 10, 25, 25, 10, 5, 5],
  [0, 0, 0, 22, 22, 0, 0, 0],
  [5, -5, -10, 0, 0, -10, -5, 5],
  [5, 10, 10, -20, -20, 10, 10, 5],
  [0, 0, 0, 0, 0, 0, 0, 0],
];

const PST_KNIGHT = [
  [-50, -40, -30, -30, -30, -30, -40, -50],
  [-40, -20, 0, 0, 0, 0, -20, -40],
  [-30, 0, 10, 15, 15, 10, 0, -30],
  [-30, 5, 15, 20, 20, 15, 5, -30],
  [-30, 0, 15, 20, 20, 15, 0, -30],
  [-30, 5, 10, 15, 15, 10, 5, -30],
  [-40, -20, 0, 5, 5, 0, -20, -40],
  [-50, -40, -30, -30, -30, -30, -40, -50],
];

const PST_BISHOP = [
  [-20, -10, -10, -10, -10, -10, -10, -20],
  [-10, 0, 0, 0, 0, 0, 0, -10],
  [-10, 0, 5, 10, 10, 5, 0, -10],
  [-10, 5, 5, 10, 10, 5, 5, -10],
  [-10, 0, 10, 10, 10, 10, 0, -10],
  [-10, 10, 10, 10, 10, 10, 10, -10],
  [-10, 5, 0, 0, 0, 0, 5, -10],
  [-20, -10, -10, -10, -10, -10, -10, -20],
];

const PST_ROOK = [
  [0, 0, 0, 0, 0, 0, 0, 0],
  [5, 10, 10, 10, 10, 10, 10, 5],
  [-5, 0, 0, 0, 0, 0, 0, -5],
  [-5, 0, 0, 0, 0, 0, 0, -5],
  [-5, 0, 0, 0, 0, 0, 0, -5],
  [-5, 0, 0, 0, 0, 0, 0, -5],
  [-5, 0, 0, 0, 0, 0, 0, -5],
  [0, 0, 0, 5, 5, 0, 0, 0],
];

const PST_QUEEN = [
  [-20, -10, -10, -5, -5, -10, -10, -20],
  [-10, 0, 0, 0, 0, 0, 0, -10],
  [-10, 0, 5, 5, 5, 5, 0, -10],
  [-5, 0, 5, 5, 5, 5, 0, -5],
  [0, 0, 5, 5, 5, 5, 0, -5],
  [-10, 5, 5, 5, 5, 5, 0, -10],
  [-10, 0, 5, 0, 0, 0, 0, -10],
  [-20, -10, -10, -5, -5, -10, -10, -20],
];

const PST_KING = [
  [-30, -40, -40, -50, -50, -40, -40, -30],
  [-30, -40, -40, -50, -50, -40, -40, -30],
  [-30, -40, -40, -50, -50, -40, -40, -30],
  [-30, -40, -40, -50, -50, -40, -40, -30],
  [-20, -30, -30, -40, -40, -30, -30, -20],
  [-10, -20, -20, -20, -20, -20, -20, -10],
  [20, 20, 0, 0, 0, 0, 20, 20],
  [20, 30, 10, 0, 0, 10, 30, 20],
];

function getPieceSquareValue(piece: Piece, row: number, col: number): number {
  const r = piece.color === 'w' ? row : 7 - row;
  switch (piece.type) {
    case 'p':
      return PST_PAWN[r][col];
    case 'n':
      return PST_KNIGHT[r][col];
    case 'b':
      return PST_BISHOP[r][col];
    case 'r':
      return PST_ROOK[r][col];
    case 'q':
      return PST_QUEEN[r][col];
    case 'k':
      return PST_KING[r][col];
  }
}

export function evaluateBoard(board: (Piece | null)[][]): number {
  let score = 0;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (!p) continue;
      const val = PIECE_VALUES[p.type] + getPieceSquareValue(p, r, c);
      score += p.color === 'w' ? val : -val;
    }
  }
  return score;
}

function orderMoves(moves: RawMove[]): RawMove[] {
  return [...moves].sort((a, b) => {
    const scoreA =
      (a.captured ? PIECE_VALUES[a.captured.type] * 10 - PIECE_VALUES[a.piece.type] : 0) +
      (a.promotion ? 800 : 0) +
      (a.isCastle ? 60 : 0);
    const scoreB =
      (b.captured ? PIECE_VALUES[b.captured.type] * 10 - PIECE_VALUES[b.piece.type] : 0) +
      (b.promotion ? 800 : 0) +
      (b.isCastle ? 60 : 0);
    return scoreB - scoreA;
  });
}

function minimax(
  state: GameState,
  depth: number,
  alpha: number,
  beta: number,
  maximizingWhite: boolean
): number {
  if (depth === 0) {
    return evaluateBoard(state.board);
  }

  const legal = orderMoves(getAllLegalRawMoves(state, state.turn));
  if (legal.length === 0) {
    if (isKingInCheck(state.board, state.turn)) {
      return state.turn === 'w' ? -99999 - depth : 99999 + depth;
    }
    return 0;
  }

  if (maximizingWhite) {
    let best = -Infinity;
    for (const m of legal) {
      const nextBoard = applyRawMoveToBoard(state.board, m);
      const nextState: GameState = {
        ...state,
        board: nextBoard,
        turn: 'b',
        enPassantTarget:
          m.piece.type === 'p' && Math.abs(m.to.row - m.from.row) === 2
            ? { row: (m.from.row + m.to.row) / 2, col: m.from.col }
            : null,
      };
      const evalScore = minimax(nextState, depth - 1, alpha, beta, false);
      if (evalScore > best) best = evalScore;
      if (evalScore > alpha) alpha = evalScore;
      if (beta <= alpha) break;
    }
    return best;
  } else {
    let best = Infinity;
    for (const m of legal) {
      const nextBoard = applyRawMoveToBoard(state.board, m);
      const nextState: GameState = {
        ...state,
        board: nextBoard,
        turn: 'w',
        enPassantTarget:
          m.piece.type === 'p' && Math.abs(m.to.row - m.from.row) === 2
            ? { row: (m.from.row + m.to.row) / 2, col: m.from.col }
            : null,
      };
      const evalScore = minimax(nextState, depth - 1, alpha, beta, true);
      if (evalScore < best) best = evalScore;
      if (evalScore < beta) beta = evalScore;
      if (beta <= alpha) break;
    }
    return best;
  }
}

export function selectAIMove(
  state: GameState,
  difficulty: AIDifficulty
): { from: SquareCoord; to: SquareCoord; promotion?: PromotionPieceType } | null {
  const legal = orderMoves(getAllLegalRawMoves(state, state.turn));
  if (legal.length === 0) return null;

  if (difficulty === 'novice') {
    // Prefer captures sometimes, otherwise weighted random top moves
    const captures = legal.filter((m) => m.captured);
    if (captures.length > 0 && Math.random() < 0.65) {
      const pick = captures[Math.floor(Math.random() * Math.min(2, captures.length))];
      return { from: pick.from, to: pick.to, promotion: pick.promotion };
    }
    const pool = legal.slice(0, Math.min(legal.length, 6));
    const pick = pool[Math.floor(Math.random() * pool.length)];
    return { from: pick.from, to: pick.to, promotion: pick.promotion };
  }

  const depth = difficulty === 'tactician' ? 2 : 3;
  const maximizingWhite = state.turn === 'w';
  let bestScore = maximizingWhite ? -Infinity : Infinity;
  let bestMoves: RawMove[] = [];

  for (const m of legal) {
    const nextBoard = applyRawMoveToBoard(state.board, m);
    const nextState: GameState = {
      ...state,
      board: nextBoard,
      turn: maximizingWhite ? 'b' : 'w',
      enPassantTarget:
        m.piece.type === 'p' && Math.abs(m.to.row - m.from.row) === 2
          ? { row: (m.from.row + m.to.row) / 2, col: m.from.col }
          : null,
    };
    const score = minimax(nextState, depth - 1, -Infinity, Infinity, !maximizingWhite);

    if (maximizingWhite) {
      if (score > bestScore) {
        bestScore = score;
        bestMoves = [m];
      } else if (score === bestScore) {
        bestMoves.push(m);
      }
    } else {
      if (score < bestScore) {
        bestScore = score;
        bestMoves = [m];
      } else if (score === bestScore) {
        bestMoves.push(m);
      }
    }
  }

  const chosen = bestMoves[Math.floor(Math.random() * bestMoves.length)] ?? legal[0];
  return { from: chosen.from, to: chosen.to, promotion: chosen.promotion };
}

export function isGameCritical(state: GameState): boolean {
  if (state.status === 'check' || state.status === 'checkmate' || state.inCheckColor !== null) {
    return true;
  }

  let whiteMat = 0;
  let blackMat = 0;
  let nonKingCount = 0;

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = state.board[r][c];
      if (!p || p.type === 'k') continue;
      nonKingCount++;
      const val = PIECE_VALUES[p.type];
      if (p.color === 'w') whiteMat += val;
      else blackMat += val;
    }
  }

  const diff = Math.abs(whiteMat - blackMat);
  if (diff >= 600) return true;
  if (nonKingCount <= 6 && diff >= 300) return true;
  return false;
}


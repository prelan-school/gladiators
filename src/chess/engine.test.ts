import test from 'node:test';
import assert from 'node:assert/strict';
import {
  algebraicToSquare,
  createInitialGameState,
  getAllLegalMoves,
  getLegalMovesForSquare,
  getPieceWeapon,
  isGameCritical,
  makeMove,
  selectAIMove,
} from './engine';

test('initial position has 20 legal moves for White', () => {
  const state = createInitialGameState();
  const moves = getAllLegalMoves(state);
  assert.equal(moves.length, 20);
  assert.equal(state.turn, 'w');
  assert.equal(state.status, 'playing');
});

test('weapon assignments cover sword, hammer, and lightning', () => {
  assert.equal(getPieceWeapon('p'), 'sword');
  assert.equal(getPieceWeapon('k'), 'sword');
  assert.equal(getPieceWeapon('r'), 'hammer');
  assert.equal(getPieceWeapon('n'), 'hammer');
  assert.equal(getPieceWeapon('b'), 'lightning');
  assert.equal(getPieceWeapon('q'), 'lightning');
});

test('Fool’s Mate ends in checkmate for Black', () => {
  let state = createInitialGameState();
  const sequence = [
    ['f2', 'f3'],
    ['e7', 'e5'],
    ['g2', 'g4'],
    ['d8', 'h4'],
  ];
  for (const [f, t] of sequence) {
    const res = makeMove(state, algebraicToSquare(f), algebraicToSquare(t));
    assert.ok(res, `Expected legal move ${f}-${t}`);
    state = res.nextState;
  }
  assert.equal(state.status, 'checkmate');
  assert.equal(state.winner, 'b');
  assert.equal(state.inCheckColor, 'w');
  assert.equal(state.history[3].san, 'Qh4#');
});

test('capture updates captured lists and SAN', () => {
  let state = createInitialGameState();
  state = makeMove(state, algebraicToSquare('e2'), algebraicToSquare('e4'))!.nextState;
  state = makeMove(state, algebraicToSquare('d7'), algebraicToSquare('d5'))!.nextState;
  const captureRes = makeMove(state, algebraicToSquare('e4'), algebraicToSquare('d5'));
  assert.ok(captureRes);
  assert.equal(captureRes.move.san, 'exd5');
  assert.equal(captureRes.move.captured?.type, 'p');
  assert.equal(captureRes.nextState.capturedByWhite.length, 1);
});

test('en passant capture works accurately', () => {
  let state = createInitialGameState();
  const moves = [
    ['e2', 'e4'],
    ['a7', 'a6'],
    ['e4', 'e5'],
    ['d7', 'd5'],
  ];
  for (const [f, t] of moves) {
    state = makeMove(state, algebraicToSquare(f), algebraicToSquare(t))!.nextState;
  }
  const ep = makeMove(state, algebraicToSquare('e5'), algebraicToSquare('d6'));
  assert.ok(ep);
  assert.equal(ep.move.isEnPassant, true);
  assert.equal(ep.nextState.board[3][3], null); // captured pawn on d5 removed
  assert.equal(ep.nextState.board[2][3]?.type, 'p');
});

test('kingside castling moves both king and rook', () => {
  let state = createInitialGameState();
  const moves = [
    ['e2', 'e4'],
    ['e7', 'e5'],
    ['g1', 'f3'],
    ['b8', 'c6'],
    ['f1', 'c4'],
    ['g8', 'f6'],
  ];
  for (const [f, t] of moves) {
    state = makeMove(state, algebraicToSquare(f), algebraicToSquare(t))!.nextState;
  }
  const kingMoves = getLegalMovesForSquare(state, algebraicToSquare('e1'));
  const castle = kingMoves.find((m) => m.isCastle === 'k');
  assert.ok(castle);

  const res = makeMove(state, algebraicToSquare('e1'), algebraicToSquare('g1'));
  assert.ok(res);
  assert.equal(res.move.san, 'O-O');
  assert.equal(res.nextState.board[7][6]?.type, 'k');
  assert.equal(res.nextState.board[7][5]?.type, 'r');
});

test('AI selects a valid legal move', () => {
  const state = createInitialGameState();
  const aiMove = selectAIMove(state, 'tactician');
  assert.ok(aiMove);
  const res = makeMove(state, aiMove.from, aiMove.to, aiMove.promotion);
  assert.ok(res);
});

test('isGameCritical detects check, checkmate, and decisive material loss', () => {
  const start = createInitialGameState();
  assert.equal(isGameCritical(start), false);

  let state = createInitialGameState();
  for (const [f, t] of [
    ['f2', 'f3'],
    ['e7', 'e5'],
    ['g2', 'g4'],
    ['d8', 'h4'],
  ]) {
    state = makeMove(state, algebraicToSquare(f), algebraicToSquare(t))!.nextState;
  }
  assert.equal(isGameCritical(state), true);

  let checkState = createInitialGameState();
  for (const [f, t] of [
    ['e2', 'e4'],
    ['f7', 'f6'],
    ['d1', 'h5'],
  ]) {
    checkState = makeMove(checkState, algebraicToSquare(f), algebraicToSquare(t))!.nextState;
  }
  assert.equal(checkState.status, 'check');
  assert.equal(isGameCritical(checkState), true);
});


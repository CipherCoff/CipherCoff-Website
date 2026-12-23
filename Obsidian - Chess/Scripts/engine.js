// Cipher Chess — Rules and Computer Player
// A board is 64 squares, index 0 = a8 and 63 = h1. A piece is color + type, e.g. "wp".

const KNIGHT_STEPS = [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]];
const DIAGONALS = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
const STRAIGHTS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const ALL_DIRECTIONS = [...DIAGONALS, ...STRAIGHTS];
const PIECE_VALUES = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 0 };

// Castling rights that are lost when a move touches these squares
const CASTLE_SQUARES = { 0: "q", 4: "kq", 7: "k", 56: "Q", 60: "KQ", 63: "K" };

const other = (color) => (color === "w" ? "b" : "w");

// Returns the square at an offset, or -1 when it falls off the board
function offset(square, [dx, dy]) {
    const x = (square % 8) + dx;
    const y = Math.floor(square / 8) + dy;
    return x >= 0 && x < 8 && y >= 0 && y < 8 ? y * 8 + x : -1;
}

function createState() {
    const back = ["r", "n", "b", "q", "k", "b", "n", "r"];
    const board = [
        ...back.map((type) => "b" + type),
        ...Array(8).fill("bp"),
        ...Array(32).fill(null),
        ...Array(8).fill("wp"),
        ...back.map((type) => "w" + type)
    ];
    return { board, turn: "w", castle: "KQkq", passant: -1, halfmoves: 0 };
}

// Is this square attacked by any piece of the given color?
function isAttacked(board, square, color) {
    const holds = (at, types) => at >= 0 && board[at]?.[0] === color && types.includes(board[at][1]);
    const pawnRow = color === "w" ? 1 : -1;

    if (holds(offset(square, [-1, pawnRow]), "p") || holds(offset(square, [1, pawnRow]), "p")) return true;
    if (KNIGHT_STEPS.some((step) => holds(offset(square, step), "n"))) return true;
    if (ALL_DIRECTIONS.some((step) => holds(offset(square, step), "k"))) return true;

    const slides = (directions, types) => directions.some((step) => {
        let at = offset(square, step);
        while (at >= 0 && !board[at]) at = offset(at, step);
        return holds(at, types);
    });
    return slides(DIAGONALS, "bq") || slides(STRAIGHTS, "rq");
}

function inCheck(state, color = state.turn) {
    return isAttacked(state.board, state.board.indexOf(color + "k"), other(color));
}

// Moves that follow piece movement, before checking king safety
function pseudoMoves(state, from) {
    const { board, turn } = state;
    const type = board[from][1];
    const moves = [];
    const add = (to, extra = {}) => moves.push({ from, to, ...extra });
    const isEnemy = (to) => board[to]?.[0] === other(turn);

    if (type === "p") {
        const forward = turn === "w" ? -1 : 1;
        const startRow = turn === "w" ? 6 : 1;
        const lastRow = turn === "w" ? 0 : 7;
        const addPawn = (to, extra) => {
            if (Math.floor(to / 8) !== lastRow) return add(to, extra);
            ["q", "r", "b", "n"].forEach((promotion) => add(to, { promotion }));
        };

        const one = offset(from, [0, forward]);
        if (one >= 0 && !board[one]) {
            addPawn(one);
            const two = offset(one, [0, forward]);
            if (Math.floor(from / 8) === startRow && !board[two]) add(two, { passant: one });
        }
        [-1, 1].forEach((side) => {
            const to = offset(from, [side, forward]);
            if (to < 0) return;
            if (isEnemy(to)) addPawn(to);
            else if (to === state.passant) add(to, { captured: to - forward * 8 });
        });
        return moves;
    }

    const directions = { n: KNIGHT_STEPS, b: DIAGONALS, r: STRAIGHTS, q: ALL_DIRECTIONS, k: ALL_DIRECTIONS }[type];
    const slides = "brq".includes(type);
    directions.forEach((step) => {
        let to = offset(from, step);
        while (to >= 0 && board[to]?.[0] !== turn) {
            add(to);
            if (!slides || board[to]) break;
            to = offset(to, step);
        }
    });

    // Castling: empty path, and the king never crosses an attacked square
    if (type === "k" && !inCheck(state)) {
        const [short, long] = turn === "w" ? ["K", "Q"] : ["k", "q"];
        const safe = (at) => !board[at] && !isAttacked(board, at, other(turn));
        if (state.castle.includes(short) && safe(from + 1) && safe(from + 2)) {
            add(from + 2, { rook: [from + 3, from + 1] });
        }
        if (state.castle.includes(long) && safe(from - 1) && safe(from - 2) && !board[from - 3]) {
            add(from - 2, { rook: [from - 4, from - 1] });
        }
    }
    return moves;
}

// Returns a new state, so undo only needs the previous ones
function applyMove(state, move) {
    const board = [...state.board];
    const piece = board[move.from];
    const isCapture = Boolean(board[move.to]) || move.captured !== undefined;

    board[move.to] = move.promotion ? state.turn + move.promotion : piece;
    board[move.from] = null;
    if (move.captured !== undefined) board[move.captured] = null;
    if (move.rook) {
        const [rookFrom, rookTo] = move.rook;
        board[rookTo] = board[rookFrom];
        board[rookFrom] = null;
    }

    const lost = (CASTLE_SQUARES[move.from] || "") + (CASTLE_SQUARES[move.to] || "");
    return {
        board,
        turn: other(state.turn),
        castle: [...state.castle].filter((right) => !lost.includes(right)).join(""),
        passant: move.passant ?? -1,
        halfmoves: isCapture || piece[1] === "p" ? 0 : state.halfmoves + 1
    };
}

function legalMoves(state) {
    return state.board.flatMap((piece, from) => {
        if (piece?.[0] !== state.turn) return [];
        return pseudoMoves(state, from).filter((move) => !inCheck(applyMove(state, move), state.turn));
    });
}

// Computer player: material and center control, searched three half-moves deep
function evaluate(state) {
    return state.board.reduce((score, piece, square) => {
        if (!piece) return score;
        const center = 7 - Math.abs(3.5 - (square % 8)) - Math.abs(3.5 - Math.floor(square / 8));
        const value = PIECE_VALUES[piece[1]] + ("pnb".includes(piece[1]) ? center * 4 : 0);
        return score + (piece[0] === state.turn ? value : -value);
    }, 0);
}

// Negamax with alpha-beta pruning
function search(state, depth, alpha, beta) {
    if (depth === 0) return evaluate(state);
    const moves = legalMoves(state);
    if (!moves.length) return inCheck(state) ? -100000 - depth : 0;

    for (const move of moves) {
        alpha = Math.max(alpha, -search(applyMove(state, move), depth - 1, -beta, -alpha));
        if (alpha >= beta) break;
    }
    return alpha;
}

function bestMove(state) {
    let best = null;
    let bestScore = -Infinity;
    for (const move of legalMoves(state)) {
        const score = -search(applyMove(state, move), 2, -Infinity, -bestScore);
        if (score > bestScore) [best, bestScore] = [move, score];
    }
    return best;
}

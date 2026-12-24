// Cipher Chess — Interface Behaviour

// DOM Elements
const Board = document.getElementById("Board");
const Status = document.getElementById("Status");
const Moves = document.getElementById("Moves");
const Mode = document.getElementById("Mode");
const ModeToggle = document.getElementById("Mode-Toggle");
const ModeValue = document.getElementById("Mode-Value");
const ModeOptions = [...Mode.querySelectorAll('[role="option"]')];
const CopyPGN = document.getElementById("Copy-PGN");
const Promotion = document.getElementById("Promotion");
const Undo = document.getElementById("Undo");
const Root = document.documentElement;

const SLIDE_MS = 250;
const FLIP_MS = 600;
const THEME_MS = 750;
const FADE_MS = 220;
const COPIED_MS = 1600;
const ENGINE_DELAY_MS = 350;
const EASING = "cubic-bezier(.2, .8, .2, 1)";
const ReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

// Translations
const I18N = {
    en: {
        "app.title": "Obsidian", "footer.by": "Developed by", "developer": "Cipher Coff", "app.theme": "Theme", "app.lang": "العربية",
        "panel.kicker": "01 — MATCH", "moves.kicker": "02 — RECORD",
        "mode.label": "Opponent", "mode.human": "Two players", "mode.engine": "Computer (black)",
        "game.new": "New game", "game.undo": "Undo", "game.flip": "Flip board", "pgn.copy": "Copy PGN", "pgn.done": "Copied", "pgn.fail": "Copy failed",
        "status.turn": "{color} to move.", "status.check": "{color} is in check.",
        "status.mate": "Checkmate. {color} wins.", "status.stalemate": "Draw by stalemate.",
        "status.draw": "Draw.", "color.w": "White", "color.b": "Black",
        "piece.k": "king", "piece.q": "queen", "piece.r": "rook",
        "piece.b": "bishop", "piece.n": "knight", "piece.p": "pawn"
    },
    ar: {
        "app.title": "أوبسيديان", "footer.by": "تطوير", "developer": "سايفر كوف", "app.theme": "المظهر", "app.lang": "English",
        "panel.kicker": "01 — المباراة", "moves.kicker": "02 — السجل",
        "mode.label": "الخصم", "mode.human": "لاعبان", "mode.engine": "الحاسوب (الأسود)",
        "game.new": "مباراة جديدة", "game.undo": "تراجع", "game.flip": "اقلب الرقعة", "pgn.copy": "انسخ PGN", "pgn.done": "تم النسخ", "pgn.fail": "تعذر النسخ",
        "status.turn": "الدور على {color}.", "status.check": "كش ملك على {color}.",
        "status.mate": "كش مات. فاز {color}.", "status.stalemate": "تعادل بانعدام الحركة.",
        "status.draw": "تعادل.", "color.w": "الأبيض", "color.b": "الأسود",
        "piece.k": "ملك", "piece.q": "وزير", "piece.r": "قلعة",
        "piece.b": "فيل", "piece.n": "حصان", "piece.p": "بيدق"
    }
};

// Game State
let opponent = "human";
let copyTimer = 0;
let history = [createState()];
let record = [];
let selected = -1;
let lastMove = null;
let flipped = false;
let manualFlip = false;
let flipTimer = 0;
let engineTimer = 0;

// Helpers
const current = () => history[history.length - 1];
const squareName = (square) => "abcdefgh"[square % 8] + (8 - Math.floor(square / 8));
const engineToMove = () => opponent === "engine" && current().turn === "b";
const t = (key, color) => I18N[Root.lang][key].replace("{color}", I18N[Root.lang][`color.${color}`]);

// Position identity, used for threefold repetition
const positionKey = ({ board, turn, castle, passant }) => [board.join(), turn, castle, passant].join("|");

function result() {
    const state = current();
    if (!legalMoves(state).length) return inCheck(state) ? "mate" : "stalemate";

    const key = positionKey(state);
    const repeats = history.filter((past) => positionKey(past) === key).length;
    const minor = state.board.filter((piece) => piece && piece[1] !== "k");
    const bareKings = !minor.length || (minor.length === 1 && "bn".includes(minor[0][1]));
    return state.halfmoves >= 100 || repeats >= 3 || bareKings ? "draw" : null;
}

// Standard algebraic notation
function notation(state, move) {
    const type = state.board[move.from][1];
    const isCapture = state.board[move.to] || move.captured !== undefined;
    let text;

    if (move.rook) {
        text = move.to > move.from ? "O-O" : "O-O-O";
    } else {
        // Name the file or rank when two identical pieces can reach the square
        const rivals = legalMoves(state).filter((rival) =>
            rival.to === move.to && rival.from !== move.from && state.board[rival.from] === state.board[move.from]);
        const [file, rank] = squareName(move.from);
        let origin = "";
        if (type === "p") origin = isCapture ? file : "";
        else if (rivals.length) {
            if (!rivals.some((rival) => rival.from % 8 === move.from % 8)) origin = file;
            else if (!rivals.some((rival) => squareName(rival.from)[1] === rank)) origin = rank;
            else origin = file + rank;
        }
        const piece = type === "p" ? "" : type.toUpperCase();
        const promotion = move.promotion ? "=" + move.promotion.toUpperCase() : "";
        text = piece + origin + (isCapture ? "x" : "") + squareName(move.to) + promotion;
    }

    const next = applyMove(state, move);
    if (inCheck(next)) text += legalMoves(next).length ? "+" : "#";
    return text;
}

// Rendering
function render() {
    const state = current();
    const outcome = result();
    const checked = inCheck(state) ? state.board.indexOf(state.turn + "k") : -1;
    const targets = legalMoves(state).filter((move) => move.from === selected).map((move) => move.to);
    const focused = document.activeElement?.dataset.square;

    const squares = state.board.map((piece, square) => {
        const button = document.createElement("button");
        const isDark = (square + Math.floor(square / 8)) % 2 === 1;
        const name = piece ? `${t(`color.${piece[0]}`)} ${t(`piece.${piece[1]}`)}` : "";

        button.type = "button";
        button.className = "Square";
        button.dataset.square = square;
        button.setAttribute("aria-label", `${squareName(square)} ${name}`);
        if (piece) {
            button.innerHTML = pieceIcon(piece[1]);
            button.classList.add(piece[0] === "w" ? "White" : "Black");
        }
        button.classList.toggle("Is-Dark", isDark);
        button.classList.toggle("Is-Selected", square === selected);
        button.classList.toggle("Is-Target", targets.includes(square));
        button.classList.toggle("Is-Check", square === checked);
        button.classList.toggle("Is-Last", square === lastMove?.from || square === lastMove?.to);
        return button;
    });

    if (flipped) squares.reverse();
    Board.replaceChildren(...squares);
    if (focused !== undefined) Board.querySelector(`[data-square="${focused}"]`).focus();

    let key = `status.${outcome}`;
    if (!outcome) key = checked >= 0 ? "status.check" : "status.turn";
    Status.textContent = t(key, outcome === "mate" ? other(state.turn) : state.turn);

    Moves.replaceChildren(...record.map((entry, index) => {
        const item = document.createElement("li");
        item.textContent = (index % 2 ? "" : `${index / 2 + 1}. `) + entry.text;
        return item;
    }));
    Moves.scrollTop = Moves.scrollHeight;
    Undo.disabled = !record.length;
    CopyPGN.disabled = !record.length;
}

// Motion
function slide(from, to) {
    const origin = Board.querySelector(`[data-square="${from}"]`).getBoundingClientRect();
    const target = Board.querySelector(`[data-square="${to}"]`);
    const end = target.getBoundingClientRect();
    target.firstElementChild?.animate(
        [{ transform: `translate(${origin.x - end.x}px, ${origin.y - end.y}px)` }, { transform: "none" }],
        { duration: SLIDE_MS, easing: EASING }
    );
}

function animateMove(move) {
    if (ReducedMotion.matches) return;
    slide(move.from, move.to);
    if (move.rook) slide(...move.rook);
}

// Two players: the side to move sits at the bottom. The flip button reverses that.
function orientBoard() {
    const blackToMove = opponent === "human" && current().turn === "b";
    const next = blackToMove !== manualFlip;
    if (next === flipped) return;

    flipped = next;
    render();
    if (ReducedMotion.matches) return;
    // Starting at 180° matches the old view, so the board appears to turn into the new one
    Board.animate(
        [{ transform: "rotate(180deg)" }, { transform: "none" }],
        { duration: FLIP_MS, easing: EASING }
    );
}

// Waits for the piece to arrive before turning the board
function scheduleFlip() {
    clearTimeout(flipTimer);
    flipTimer = setTimeout(() => {
        if (!result()) orientBoard();
    }, SLIDE_MS + 150);
}

// Turns
function play(move) {
    record.push({ text: notation(current(), move), move });
    history.push(applyMove(current(), move));
    lastMove = move;
    selected = -1;
    render();
    animateMove(move);
    scheduleFlip();
    scheduleEngine();
}

function scheduleEngine() {
    clearTimeout(engineTimer);
    if (!engineToMove() || result()) return;
    engineTimer = setTimeout(() => play(bestMove(current())), ENGINE_DELAY_MS);
}

function choosePromotion(moves) {
    Promotion.replaceChildren(...moves.map((move) => {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "Pill";
        button.classList.add(current().turn === "w" ? "White" : "Black");
        button.innerHTML = pieceIcon(move.promotion);
        button.setAttribute("aria-label", t(`piece.${move.promotion}`));
        button.addEventListener("click", () => {
            Promotion.close();
            play(move);
        });
        return button;
    }));
    Promotion.showModal();
}

function selectSquare(square) {
    if (engineToMove() || result()) return;

    const moves = legalMoves(current()).filter((move) => move.from === selected && move.to === square);
    if (moves.length > 1) return choosePromotion(moves);
    if (moves.length) return play(moves[0]);

    selected = current().board[square]?.[0] === current().turn ? square : -1;
    render();
}

function undoMove() {
    // Against the computer, go back to your own turn
    do {
        if (!record.length) break;
        history.pop();
        record.pop();
    } while (engineToMove());
    lastMove = record.at(-1)?.move ?? null;
    selected = -1;
    render();
    orientBoard();
    scheduleEngine();
}

function newGame() {
    history = [createState()];
    record = [];
    lastMove = null;
    selected = -1;
    render();
    orientBoard();
    scheduleEngine();
}

// PGN Export
function buildPGN() {
    const outcome = result();
    let score = "*";
    if (outcome === "mate") score = current().turn === "w" ? "0-1" : "1-0";
    else if (outcome) score = "1/2-1/2";

    const computer = opponent === "engine";
    const tags = {
        Event: "Casual game", Site: "Cipher Chess",
        Date: new Date().toLocaleDateString("en-CA").replaceAll("-", "."), Round: "-",
        White: "Player", Black: computer ? "Computer" : "Player", Result: score
    };
    const header = Object.entries(tags).map(([name, value]) => `[${name} "${value}"]`).join("\n");
    const moves = record.map((entry, index) => (index % 2 ? "" : `${index / 2 + 1}. `) + entry.text);
    return `${header}\n\n${[...moves, score].join(" ")}\n`;
}

// Fallback for browsers that block the Clipboard API, such as on local files
function copyWithField(text) {
    const field = document.createElement("textarea");
    field.value = text;
    document.body.append(field);
    field.select();
    const copied = document.execCommand("copy");
    field.remove();
    return copied;
}

async function copyPGN() {
    const text = buildPGN();
    let copied = true;
    try {
        await navigator.clipboard.writeText(text);
    } catch {
        copied = copyWithField(text);
    }
    CopyPGN.textContent = I18N[Root.lang][copied ? "pgn.done" : "pgn.fail"];
    clearTimeout(copyTimer);
    copyTimer = setTimeout(() => { CopyPGN.textContent = I18N[Root.lang]["pgn.copy"]; }, COPIED_MS);
}

// Opponent Dropdown
function setDropdown(open) {
    Mode.classList.toggle("Is-Open", open);
    ModeToggle.setAttribute("aria-expanded", open);
}

function chooseOpponent(value) {
    opponent = value;
    ModeOptions.forEach((option) => option.setAttribute("aria-selected", option.dataset.value === value));
    // Keeping the key on the label lets a language switch translate it
    ModeValue.dataset.i18n = `mode.${value}`;
    ModeValue.textContent = I18N[Root.lang][ModeValue.dataset.i18n];
    setDropdown(false);
    ModeToggle.focus();
    orientBoard();
    scheduleEngine();
}

// Transitions
// Spreads the new theme as a growing circle that starts at the toggle button
function switchTheme(theme) {
    const apply = () => {
        Root.dataset.theme = theme;
        save("theme", theme);
    };
    if (!document.startViewTransition || ReducedMotion.matches) return apply();

    const rect = document.getElementById("Theme-Toggle").getBoundingClientRect();
    const x = rect.left + rect.width / 2;
    const y = rect.top + rect.height / 2;
    const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));

    document.startViewTransition(apply).ready.then(() => {
        Root.animate(
            { clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
            { duration: THEME_MS, easing: EASING, pseudoElement: "::view-transition-new(root)" }
        );
    }).catch(() => {});
}

// Fades out, swaps the text and direction, then fades back in
async function switchLanguage(lang) {
    if (ReducedMotion.matches) return setLanguage(lang);

    const hidden = { opacity: 0, filter: "blur(6px)" };
    const shown = { opacity: 1, filter: "blur(0)" };
    const fadeOut = document.body.animate([shown, hidden], { duration: FADE_MS, fill: "forwards" });
    await fadeOut.finished;
    setLanguage(lang);
    fadeOut.cancel();
    document.body.animate([hidden, shown], { duration: FADE_MS });
}

// Preferences
function save(key, value) {
    try { localStorage.setItem(key, value); } catch {}
}

function load(key) {
    try { return localStorage.getItem(key); } catch { return null; }
}

function setLanguage(lang) {
    Root.lang = lang;
    Root.dir = lang === "ar" ? "rtl" : "ltr";
    document.querySelectorAll("[data-i18n]").forEach((element) => {
        element.textContent = I18N[lang][element.dataset.i18n];
    });
    save("lang", lang);
    render();
}

// Events
Board.addEventListener("click", (event) => {
    const button = event.target.closest(".Square");
    if (button) selectSquare(Number(button.dataset.square));
});

// Arrow keys move between squares
Board.addEventListener("keydown", (event) => {
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -8, ArrowDown: 8 }[event.key];
    if (!step) return;
    event.preventDefault();
    const squares = [...Board.children];
    squares[squares.indexOf(document.activeElement) + step]?.focus();
});

document.getElementById("New-Game").addEventListener("click", newGame);
Undo.addEventListener("click", undoMove);
CopyPGN.addEventListener("click", copyPGN);
ModeToggle.addEventListener("click", () => setDropdown(!Mode.classList.contains("Is-Open")));
ModeOptions.forEach((option) => option.addEventListener("click", () => chooseOpponent(option.dataset.value)));

Mode.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
        setDropdown(false);
        ModeToggle.focus();
    }
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    setDropdown(true);
    const index = ModeOptions.indexOf(document.activeElement);
    const next = index < 0 ? 0 : (index + step + ModeOptions.length) % ModeOptions.length;
    ModeOptions[next].focus();
});

// Close when the user clicks or tabs elsewhere
document.addEventListener("click", (event) => {
    if (!Mode.contains(event.target)) setDropdown(false);
});
Mode.addEventListener("focusout", (event) => {
    if (event.relatedTarget && !Mode.contains(event.relatedTarget)) setDropdown(false);
});

document.getElementById("Flip").addEventListener("click", () => {
    manualFlip = !manualFlip;
    orientBoard();
});

document.getElementById("Theme-Toggle").addEventListener("click", () => {
    switchTheme(Root.dataset.theme === "gothic" ? "academia" : "gothic");
});

document.getElementById("Lang-Toggle").addEventListener("click", () => {
    switchLanguage(Root.lang === "en" ? "ar" : "en");
});

// Start
Root.dataset.theme = load("theme") || "academia";
setLanguage(load("lang") === "ar" ? "ar" : "en");
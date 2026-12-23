// Cipher Chess — Piece Icons
// Line icons in the Cipher style: 32 x 32 grid, 2px stroke, round caps and joins

const PIECE_BASE = "M8 28h16M10 24h12v4H10z";

const PIECE_PATHS = {
    p: "M16 7a4 4 0 1 1 0 8 4 4 0 0 1 0-8zM12.5 15h7M14 15c0 4-1 7-3 9h10c-2-2-3-5-3-9",
    r: "M9 5v6l3 3v10h8V14l3-3V5h-4v3h-2V5h-2v3h-2V5z",
    n: "M11 24c0-5 3-7 5-9l-6 3-3-3 6-8 2-3 2 3c5 1 7 6 7 10 0 3-1 5-1 7zM15 11h.01",
    b: "M16 3v2M16 5c-4 3-6 6-6 9 0 2 1 4 3 5l-1 5h8l-1-5c2-1 3-3 3-5 0-3-2-6-6-9zM18 10l-3 4",
    q: "M11 24L7 9l5 6 4-10 4 10 5-6-4 15zM7 7h.01M16 3h.01M25 7h.01",
    k: "M16 3v8M13 6h6M12 24c-7-6-6-13-1-13 3 0 5 2 5 5 0-3 2-5 5-5 5 0 6 7-1 13z"
};

// The markup is built from the constants above only
function pieceIcon(type) {
    return `<svg class="Piece" viewBox="0 0 32 32" aria-hidden="true">
        <path d="${PIECE_PATHS[type]}"/><path d="${PIECE_BASE}"/>
    </svg>`;
}
import { Chess } from "https://cdn.jsdelivr.net/npm/chess.js@1.4.0/+esm";

const game = new Chess();

// DOM Elements
const boardEl = document.getElementById("board");
const steelFrame = document.getElementById("steelFrame");
const statusEl = document.getElementById("status");
const modeBadge = document.getElementById("modeBadge");
const movesEl = document.getElementById("moves");
const setupModal = document.getElementById("setupModal");
const promoModal = document.getElementById("promoModal");
const promoGrid = document.getElementById("promoGrid");

const topBar = document.getElementById("topBar");
const botBar = document.getElementById("botBar");
const topName = document.getElementById("topName");
const botName = document.getElementById("botName");
const topAvatar = document.getElementById("topAvatar");
const botAvatar = document.getElementById("botAvatar");
const topCap = document.getElementById("topCap");
const botCap = document.getElementById("botCap");
const topClock = document.getElementById("topClock");
const botClock = document.getElementById("botClock");

const glyph = {
  wk:"♔", wq:"♕", wr:"♖", wb:"♗", wn:"♘", wp:"♙",
  bk:"♚", bq:"♛", br:"♜", bb:"♝", bn:"♞", bp:"♟︎"
};
const valMap = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };

// Settings & State
let mode = "ai"; // "ai" | "pvp"
let aiDiff = 2;  // 1 | 2 | 3
let timeLimit = 300; // seconds (0 = unlimited)
let p1Name = ArcadeCore.getProfile().name;
let p2Name = "Royal AI";

let selected = null;
let legalTargets = [];
let flipped = false;
let lastMove = null;
let view3d = true;
let gameOverReason = null;
let pendingPromo = null;
let aiThinking = false;

let wTime = 300, bTime = 300;
let timerId = null;
let arcadeResultRecorded = false;
let chessScore = 0;
document.getElementById("p1Input").value = p1Name;
const arcadeSession = ArcadeCore.initGame({
  id: "chess",
  title: "Royal Chess",
  restart: () => startNewGame()
});

function playMoveSound(moveObj) {
  ArcadeCore.playSound(game.isCheck() ? "score" : "move");
}

// Setup UI interactions
document.querySelectorAll("#modeSeg button").forEach(btn => {
  btn.onclick = () => {
    document.querySelectorAll("#modeSeg button").forEach(b => b.classList.remove("active"));
    btn.classList.add("active");
    mode = btn.dataset.mode;
    document.getElementById("diffField").style.display = mode === "ai" ? "block" : "none";
    document.getElementById("p2Field").style.display = mode === "pvp" ? "block" : "none";
  };
});
document.querySelectorAll("#diffSeg button").forEach(btn => {
  btn.onclick = () => {
    document.querySelectorAll("#diffSeg button").forEach(b => b.classList.remove("active"));
    btn.classList.add("active");
    aiDiff = Number(btn.dataset.diff);
  };
});
document.querySelectorAll("#timeSeg button").forEach(btn => {
  btn.onclick = () => {
    document.querySelectorAll("#timeSeg button").forEach(b => b.classList.remove("active"));
    btn.classList.add("active");
    timeLimit = Number(btn.dataset.time);
  };
});

document.getElementById("startMatch").onclick = () => {
  p1Name = document.getElementById("p1Input").value.trim() || "Player 1";
  if (mode === "ai") {
    const label = aiDiff === 1 ? "Easy" : aiDiff === 2 ? "Medium" : "Hard";
    p2Name = `Royal AI (${label})`;
  } else {
    p2Name = document.getElementById("p2Input").value.trim() || "Player 2";
  }
  setupModal.classList.add("hidden");
  startNewGame();
};

document.getElementById("openSetup").onclick = () => {
  stopTimer();
  setupModal.classList.remove("hidden");
};

// Clock logic
function fmtTime(sec) {
  if (timeLimit === 0) return "∞";
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, "0")}`;
}
function stopTimer() {
  if (timerId) clearInterval(timerId);
  timerId = null;
}
function startTimer() {
  stopTimer();
  if (timeLimit === 0) return;
  timerId = setInterval(() => {
    if (game.isGameOver() || gameOverReason) { stopTimer(); return; }
    if (game.turn() === "w") {
      wTime -= 1;
      if (wTime <= 0) { wTime = 0; gameOverReason = `Time out! ${p2Name} wins!`; stopTimer(); updateInfo(); }
    } else {
      bTime -= 1;
      if (bTime <= 0) { bTime = 0; gameOverReason = `Time out! ${p1Name} wins!`; stopTimer(); updateInfo(); }
    }
    updateClocks();
  }, 1000);
}
function updateClocks() {
  const wStr = fmtTime(wTime);
  const bStr = fmtTime(bTime);
  if (flipped) {
    topClock.textContent = wStr;
    botClock.textContent = bStr;
    topClock.classList.toggle("low", timeLimit > 0 && wTime <= 15);
    botClock.classList.toggle("low", timeLimit > 0 && bTime <= 15);
  } else {
    topClock.textContent = bStr;
    botClock.textContent = wStr;
    topClock.classList.toggle("low", timeLimit > 0 && bTime <= 15);
    botClock.classList.toggle("low", timeLimit > 0 && wTime <= 15);
  }
}

// Game Reset
function startNewGame() {
  game.reset();
  arcadeResultRecorded = false;
  chessScore = 0;
  arcadeSession.setScore(0, { sound: false });
  selected = null;
  legalTargets = [];
  lastMove = null;
  gameOverReason = null;
  aiThinking = false;
  wTime = timeLimit;
  bTime = timeLimit;
  modeBadge.textContent = mode === "ai" ? "VS AI" : "2 PLAYERS";
  render();
  startTimer();
}

function updateChessScore(moveObj) {
  const capturePoints = (valMap[moveObj.captured] || 0) * 10;
  chessScore = Math.max(0, chessScore + (moveObj.color === "w" ? 1 + capturePoints : -capturePoints));
  arcadeSession.setScore(chessScore, { sound: false });
}

// Captured pieces helper
function getCaptured() {
  const start = { p:8, n:2, b:2, r:2, q:1 };
  const currW = { p:0, n:0, b:0, r:0, q:0 };
  const currB = { p:0, n:0, b:0, r:0, q:0 };
  for (const row of game.board()) {
    for (const sq of row) {
      if (!sq || sq.type === "k") continue;
      if (sq.color === "w") currW[sq.type]++;
      else currB[sq.type]++;
    }
  }
  const order = ["q","r","b","n","p"];
  let wLost = "", bLost = "", wMat = 0, bMat = 0;
  for (const t of order) {
    const wl = start[t] - currW[t];
    const bl = start[t] - currB[t];
    wLost += glyph["w" + t].repeat(wl);
    bLost += glyph["b" + t].repeat(bl);
    wMat += currW[t] * valMap[t];
    bMat += currB[t] * valMap[t];
  }
  const diff = wMat - bMat;
  return {
    whiteCap: bLost + (diff > 0 ? ` +${diff}` : ""),
    blackCap: wLost + (diff < 0 ? ` +${Math.abs(diff)}` : "")
  };
}

function findKingSquare(color) {
  for (const row of game.board()) {
    for (const sq of row) {
      if (sq && sq.type === "k" && sq.color === color) return sq.square;
    }
  }
  return null;
}

function render() {
  boardEl.innerHTML = "";
  const files = flipped ? [7,6,5,4,3,2,1,0] : [0,1,2,3,4,5,6,7];
  const ranks = flipped ? [1,2,3,4,5,6,7,8] : [8,7,6,5,4,3,2,1];
  const checkSq = game.isCheck() ? findKingSquare(game.turn()) : null;

  ranks.forEach((rank, rIdx) => {
    files.forEach((file, fIdx) => {
      const name = "abcdefgh"[file] + rank;
      const piece = game.get(name);
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "square " + ((file + rank) % 2 ? "dark" : "light");

      if (lastMove && (name === lastMove.from || name === lastMove.to)) btn.classList.add("last-move");
      if (selected === name) btn.classList.add("selected");
      if (checkSq === name) btn.classList.add("in-check");
      if (legalTargets.includes(name)) btn.classList.add(piece ? "capture" : "target");

      if (fIdx === 0) {
        const cr = document.createElement("span");
        cr.className = "coord rank"; cr.textContent = rank;
        btn.appendChild(cr);
      }
      if (rIdx === 7) {
        const cf = document.createElement("span");
        cf.className = "coord file"; cf.textContent = "abcdefgh"[file];
        btn.appendChild(cf);
      }

      if (piece) {
        const span = document.createElement("span");
        span.className = `piece ${piece.color}`;
        span.textContent = glyph[piece.color + piece.type];
        btn.appendChild(span);
      }

      btn.addEventListener("click", () => onSquareClick(name));
      boardEl.appendChild(btn);
    });
  });

  updateInfo();
}

function updateInfo() {
  const cap = getCaptured();
  if (flipped) {
    topName.textContent = p1Name; topAvatar.textContent = "♔"; topAvatar.className = "p-avatar w"; topCap.textContent = cap.whiteCap;
    botName.textContent = p2Name; botAvatar.textContent = "♚"; botAvatar.className = "p-avatar b"; botCap.textContent = cap.blackCap;
    topBar.classList.toggle("active", game.turn() === "w" && !gameOverReason && !game.isGameOver());
    botBar.classList.toggle("active", game.turn() === "b" && !gameOverReason && !game.isGameOver());
  } else {
    topName.textContent = p2Name; topAvatar.textContent = "♚"; topAvatar.className = "p-avatar b"; topCap.textContent = cap.blackCap;
    botName.textContent = p1Name; botAvatar.textContent = "♔"; botAvatar.className = "p-avatar w"; botCap.textContent = cap.whiteCap;
    topBar.classList.toggle("active", game.turn() === "b" && !gameOverReason && !game.isGameOver());
    botBar.classList.toggle("active", game.turn() === "w" && !gameOverReason && !game.isGameOver());
  }

  updateClocks();

  let msg;
  if (gameOverReason) {
    msg = gameOverReason;
  } else if (game.isCheckmate()) {
    const winner = game.turn() === "w" ? p2Name : p1Name;
    msg = `Checkmate! ${winner} wins!`;
    stopTimer();
  } else if (game.isStalemate()) {
    msg = "Draw — Stalemate"; stopTimer();
  } else if (game.isDraw()) {
    msg = "Game Draw!"; stopTimer();
  } else {
    const turnName = game.turn() === "w" ? p1Name : p2Name;
    msg = `${turnName} to move` + (game.isCheck() ? " — CHECK!" : "");
    if (aiThinking) msg = `${p2Name} thinking...`;
  }
  statusEl.textContent = msg;
  if ((gameOverReason || game.isGameOver()) && !arcadeResultRecorded) {
    const playerWon = msg.includes(p1Name + " wins");
    if (playerWon) chessScore += 100;
    arcadeSession.setScore(chessScore, { sound: false });
    arcadeSession.finish(playerWon ? "win" : "gameover");
    arcadeResultRecorded = true;
  }

  const history = game.history();
  movesEl.innerHTML = "";
  if (!history.length) {
    movesEl.textContent = "Moves will appear here.";
  } else {
    for (let i = 0; i < history.length; i += 2) {
      const row = document.createElement("div");
      row.className = "move-row";
      row.innerHTML = `<span class="move-num">${Math.floor(i/2)+1}.</span><span>${history[i]}</span><span>${history[i+1] || ""}</span>`;
      movesEl.appendChild(row);
    }
    movesEl.scrollTop = movesEl.scrollHeight;
  }
}

function executeMove(from, to, promotion) {
  try {
    const played = game.move({ from, to, ...(promotion ? { promotion } : {}) });
    lastMove = { from: played.from, to: played.to };
    updateChessScore(played);
    playMoveSound(played);
  } catch (e) {}
  selected = null;
  legalTargets = [];
  render();

  if (mode === "ai" && game.turn() === "b" && !game.isGameOver() && !gameOverReason) {
    aiThinking = true;
    updateInfo();
    setTimeout(makeAIMove, 260);
  }
}

function onSquareClick(square) {
  if (game.isGameOver() || gameOverReason || aiThinking) return;
  if (mode === "ai" && game.turn() === "b") return;

  const piece = game.get(square);

  if (selected && legalTargets.includes(square)) {
    const moving = game.get(selected);
    if (moving?.type === "p" && (square[1] === "8" || square[1] === "1")) {
      openPromotion(selected, square, moving.color);
      return;
    }
    executeMove(selected, square);
    return;
  }

  if (piece && piece.color === game.turn()) {
    selected = square;
    legalTargets = game.moves({ square, verbose: true }).map(m => m.to);
  } else {
    selected = null;
    legalTargets = [];
  }
  render();
}

function openPromotion(from, to, color) {
  pendingPromo = { from, to };
  promoGrid.innerHTML = "";
  ["q","r","b","n"].forEach(t => {
    const b = document.createElement("button");
    b.className = "promo-btn";
    b.textContent = glyph[color + t];
    b.onclick = () => {
      promoModal.classList.add("hidden");
      executeMove(pendingPromo.from, pendingPromo.to, t);
      pendingPromo = null;
    };
    promoGrid.appendChild(b);
  });
  promoModal.classList.remove("hidden");
}

// Simple Minimax AI with Material + Center control
function evaluateBoard() {
  if (game.isCheckmate()) return game.turn() === "w" ? -9999 : 9999;
  if (game.isDraw()) return 0;
  let score = 0;
  const board = game.board();
  for (let r = 0; r < 8; r++) {
    for (let f = 0; f < 8; f++) {
      const p = board[r][f];
      if (!p) continue;
      let v = valMap[p.type] * 100;
      const centerBonus = (3.5 - Math.abs(3.5 - f)) + (3.5 - Math.abs(3.5 - r));
      v += centerBonus * (p.type === "p" || p.type === "n" ? 4 : 2);
      score += p.color === "w" ? v : -v;
    }
  }
  return score;
}

function minimax(depth, alpha, beta, maximizing) {
  if (depth === 0 || game.isGameOver()) return evaluateBoard();
  const moves = game.moves();
  if (maximizing) {
    let best = -Infinity;
    for (const m of moves) {
      game.move(m);
      const val = minimax(depth - 1, alpha, beta, false);
      game.undo();
      if (val > best) best = val;
      if (best > alpha) alpha = best;
      if (beta <= alpha) break;
    }
    return best;
  } else {
    let best = Infinity;
    for (const m of moves) {
      game.move(m);
      const val = minimax(depth - 1, alpha, beta, true);
      game.undo();
      if (val < best) best = val;
      if (best < beta) beta = best;
      if (beta <= alpha) break;
    }
    return best;
  }
}

function makeAIMove() {
  const moves = game.moves({ verbose: true });
  if (!moves.length) { aiThinking = false; render(); return; }

  let chosen;
  if (aiDiff === 1) {
    // Easy: mostly random, occasionally captures
    const caps = moves.filter(m => m.captured);
    chosen = (caps.length && Math.random() < 0.45)
      ? caps[Math.floor(Math.random() * caps.length)]
      : moves[Math.floor(Math.random() * moves.length)];
  } else {
    const depth = aiDiff === 2 ? 1 : 2;
    let bestVal = Infinity;
    let bestMoves = [];
    for (const m of moves) {
      game.move(m);
      const val = minimax(depth - 1, -Infinity, Infinity, true);
      game.undo();
      if (val < bestVal) { bestVal = val; bestMoves = [m]; }
      else if (val === bestVal) bestMoves.push(m);
    }
    chosen = bestMoves[Math.floor(Math.random() * bestMoves.length)];
  }

  aiThinking = false;
  const played = game.move(chosen);
  lastMove = { from: played.from, to: played.to };
  updateChessScore(played);
  playMoveSound(played);
  render();
}

// Sidebar Buttons
document.getElementById("undo").onclick = () => {
  if (aiThinking) return;
  if (mode === "ai") { game.undo(); game.undo(); }
  else game.undo();
  gameOverReason = null;
  selected = null; legalTargets = [];
  const h = game.history({ verbose: true });
  lastMove = h.length ? { from: h[h.length - 1].from, to: h[h.length - 1].to } : null;
  render();
};

document.getElementById("flip").onclick = () => {
  flipped = !flipped;
  render();
};

document.getElementById("toggle3d").onclick = (e) => {
  view3d = !view3d;
  steelFrame.classList.toggle("tilt-3d", view3d);
  e.target.textContent = `3D View: ${view3d ? "ON" : "OFF"}`;
};

document.getElementById("soundBtn").onclick = (e) => {
  ArcadeCore.setMuted(!ArcadeCore.isMuted());
};
ArcadeCore.setMuted(ArcadeCore.isMuted());

document.getElementById("resign").onclick = () => {
  if (game.isGameOver() || gameOverReason) return;
  const loser = game.turn() === "w" ? p1Name : p2Name;
  const winner = game.turn() === "w" ? p2Name : p1Name;
  gameOverReason = `${loser} resigned — ${winner} wins!`;
  stopTimer();
  updateInfo();
};

// Initial background board render behind setup modal
render();

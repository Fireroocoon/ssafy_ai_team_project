let rows = 8;
let cols = 8;
let mineCount = 10;

const settings = {
  easy: { mineCount: 10 },
  normal: { mineCount: 20 },
  hard: { mineCount: 30 }
};

let board = [];
let revealed = [];
let flags = [];
let gameOver = false;

const boardElement = document.getElementById("board");
const statusElement = document.getElementById("status");
const resetButton = document.getElementById("resetButton");
const difficultyElement = document.getElementById("difficulty");
const rowsInput = document.getElementById("rows");
const colsInput = document.getElementById("cols");
const flagCountElement = document.getElementById("flagCount");

resetButton.addEventListener("click", startGame);

function startGame() {
  const overlay = document.getElementById("boomOverlay");
  overlay.classList.remove("active");
  overlay.innerHTML = "";
  rows = Number(rowsInput.value) || 8;
  cols = Number(colsInput.value) || 8;
  const config = settings[difficultyElement.value];
  mineCount = Math.min(config.mineCount, rows * cols - 1);

  board = Array(rows).fill(null).map(() => Array(cols).fill(0));
  revealed = Array(rows).fill(null).map(() => Array(cols).fill(false));
  flags = Array(rows).fill(null).map(() => Array(cols).fill(false));
  gameOver = false;
  statusElement.textContent = "게임 중...";
  boardElement.style.gridTemplateColumns = `repeat(${cols}, 30px)`;
  boardElement.innerHTML = "";
  placeMines();
  calculateNumbers();
  renderBoard();
  updateFlagCount();
}

function placeMines() {
  let placed = 0;
  while (placed < mineCount) {
    const r = Math.floor(Math.random() * rows);
    const c = Math.floor(Math.random() * cols);
    if (board[r][c] === "M") continue;
    board[r][c] = "M";
    placed++;
  }
}

function calculateNumbers() {
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (board[r][c] === "M") continue;
      board[r][c] = countMines(r, c);
    }
  }
}

function countMines(r, c) {
  let count = 0;
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (dr === 0 && dc === 0) continue;
      const nr = r + dr;
      const nc = c + dc;
      if (nr >= 0 && nr < rows && nc >= 0 && nc < cols && board[nr][nc] === "M") {
        count++;
      }
    }
  }
  return count;
}

function renderBoard() {
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const cell = document.createElement("div");
      cell.className = "cell";
      cell.dataset.row = r;
      cell.dataset.col = c;
      cell.addEventListener("click", onCellClick);
      cell.addEventListener("contextmenu", onCellRightClick);
      boardElement.appendChild(cell);
    }
  }
}

function onCellClick(event) {
  if (gameOver) return;
  const r = Number(event.target.dataset.row);
  const c = Number(event.target.dataset.col);
  if (flags[r][c]) return;
  revealCell(r, c);
  checkGameEnd();
}

function onCellRightClick(event) {
  event.preventDefault();
  if (gameOver) return;
  const r = Number(event.target.dataset.row);
  const c = Number(event.target.dataset.col);
  if (revealed[r][c]) return;

  flags[r][c] = !flags[r][c];
  event.target.classList.toggle("flagged", flags[r][c]);
  updateFlagCount();
}

function revealCell(r, c) {
  if (r < 0 || r >= rows || c < 0 || c >= cols) return;
  if (revealed[r][c] || flags[r][c]) return;
  revealed[r][c] = true;
  const cell = boardElement.children[r * cols + c];
  cell.classList.add("revealed");

  if (board[r][c] === "M") {
    cell.classList.add("mine");
    cell.textContent = "💣";
    showBlueBurst();
    endGame(false);
    return;
  }

  if (board[r][c] > 0) {
    cell.textContent = board[r][c];
  } else {
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (dr === 0 && dc === 0) continue;
        revealCell(r + dr, c + dc);
      }
    }
  }
}

function checkGameEnd() {
  let safeCount = 0;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (!revealed[r][c]) safeCount++;
    }
  }
  if (safeCount === mineCount && !gameOver) {
    endGame(true);
  }
}

function endGame(won) {
  gameOver = true;
  statusElement.textContent = won ? "승리!" : "패배!";
  if (!won) revealAllMines();
}

function revealAllMines() {
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (board[r][c] === "M") {
        const cell = boardElement.children[r * cols + c];
        cell.classList.add("revealed", "mine");
        cell.textContent = "💣";
      }
    }
  }
}

function updateFlagCount() {
  const usedFlags = flags.reduce((sum, row) => {
    return sum + row.filter(Boolean).length;
  }, 0);
  flagCountElement.textContent = `깃발: ${usedFlags}`;
}

function showBlueBurst() {
  const overlay = document.getElementById("boomOverlay");
  overlay.innerHTML = "";
  overlay.classList.add("active");

  const ring = document.createElement("div");
  ring.className = "burstRing";
  overlay.appendChild(ring);

  for (let i = 0; i < 24; i++) {
    const spark = document.createElement("div");
    spark.className = "spark";
    const dx = Math.round((Math.random() - 0.5) * 1000) + "px";
    const dy = Math.round((Math.random() - 0.5) * 700) + "px";
    spark.style.left = "50%";
    spark.style.top = "50%";
    spark.style.setProperty("--dx", dx);
    spark.style.setProperty("--dy", dy);
    overlay.appendChild(spark);
  }

  const explosionImg = document.createElement("img");
  explosionImg.src = "ssafy-boom.png";
  explosionImg.className = "boomImage";
  overlay.appendChild(explosionImg);

  setTimeout(() => {
    overlay.querySelectorAll(".spark, .burstRing").forEach(el => el.remove());
  }, 900);
}


startGame();


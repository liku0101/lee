// ===== 1. 윷놀이판 좌표 [가로%, 세로%] =====
const spots = [];
// 바깥 길 20칸: 오른쪽 아래에서 출발해 반시계 방향
for (let i = 0; i < 5; i++) spots[i]      = [90, 90 - i * 16];
for (let i = 0; i < 5; i++) spots[5 + i]  = [90 - i * 16, 10];
for (let i = 0; i < 5; i++) spots[10 + i] = [10, 10 + i * 16];
for (let i = 0; i < 5; i++) spots[15 + i] = [10 + i * 16, 90];
// 대각선 칸 (20~28번, 22번이 정가운데)
Object.assign(spots, {
  20: [76.7, 23.3], 21: [63.3, 36.7], 22: [50, 50], 23: [36.7, 63.3], 24: [23.3, 76.7],
  25: [23.3, 23.3], 26: [36.7, 36.7], 27: [63.3, 63.3], 28: [76.7, 76.7]
});
const EXIT = 29;          // 탈출구 (출발점과 같은 자리)
spots[EXIT] = [90, 90];

// ===== 2. 말이 걷는 길 =====
const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
const routes = {
  outer:  [...range(0, 19), EXIT],
  right:  [...range(0, 5), ...range(20, 24), ...range(15, 19), EXIT], // 첫 모서리 지름길
  left:   [...range(0, 10), 25, 26, 22, 27, 28, EXIT],               // 둘째 모서리 지름길
  center: [...range(0, 5), 20, 21, 22, 27, 28, EXIT]                 // 가운데에서 꺾기
};

// ===== 3. 게임 상태 =====
const colors = ["#e3b448", "#7fc8f8", "#f29ac0", "#9be38b"];
let players = [], turn = 0;
let chances = 0, successCount = 0, combo = 0;
let needle = 0, speed = 1, startTime = 0;
let playing = false;   // 게이지가 움직이는 중인지

const $ = (id) => document.getElementById(id);

// ===== 4. 시작 =====
document.querySelectorAll("#countButtons button").forEach((button) => {
  button.onclick = () => {
    const count = Number(button.dataset.count);
    players = range(1, count).map((n) => ({ name: n + "번", route: "outer", pos: 0 }));
    $("startScreen").hidden = true;
    $("gameScreen").hidden = false;
    drawBoard();
    startTurn();
  };
});

function drawBoard() {
  spots.forEach(([x, y], i) => {
    const spot = document.createElement("div");
    spot.className = "spot";
    if ([5, 10, 15, 22].includes(i)) spot.classList.add("big");
    if (i === EXIT) { spot.classList.add("exit"); spot.textContent = "탈출"; }
    if (i === 0) return;            // 출발점은 탈출구와 겹치므로 생략
    spot.style.left = x + "%";
    spot.style.top = y + "%";
    $("board").appendChild(spot);
  });
  players.forEach((p, i) => {
    p.token = document.createElement("div");
    p.token.className = "token";
    p.token.textContent = i + 1;
    p.token.style.background = colors[i];
    $("board").appendChild(p.token);
  });
}

// 말 위치와 참가자 목록 새로 그리기
function update() {
  $("players").innerHTML = "";
  players.forEach((p, i) => {
    const [x, y] = spots[routes[p.route][p.pos]];
    p.token.style.left = (x - i * 3) + "%";   // 겹치지 않게 살짝 비켜 놓기
    p.token.style.top = (y - i * 3) + "%";
    const label = document.createElement("span");
    label.className = "player" + (i === turn ? " now" : "");
    label.style.color = colors[i];
    label.textContent = `${p.name}: 남은 칸 ${routes[p.route].length - 1 - p.pos}`;
    $("players").appendChild(label);
  });
}

// ===== 5. 차례와 게이지 =====
function startTurn() {
  chances = 2 + Math.floor(Math.random() * 4);   // 2~5번
  successCount = 0;
  combo = 0;
  update();
  startGauge(`${players[turn].name} 차례! 기회 ${chances}번`);
}

function startGauge(text) {
  $("message").textContent = text;
  $("actionButton").disabled = false;
  speed = 0.8 + Math.random() * 0.6;   // 매번 다른 속도
  startTime = performance.now();
  playing = true;
  requestAnimationFrame(moveNeedle);
}

// 바늘이 0 → 100 → 0 으로 왕복
function moveNeedle(now) {
  if (!playing) return;
  const t = (Math.max(0, now - startTime) / 1000 * speed) % 2;
  needle = (t <= 1 ? t : 2 - t) * 100;
  $("needle").style.left = needle + "%";
  requestAnimationFrame(moveNeedle);
}

function stopGauge() {
  if (!playing) return;
  playing = false;
  $("actionButton").disabled = true;
  chances--;
  const distance = Math.abs(needle - 50);   // 가운데에서 떨어진 거리

  if (distance <= 13) {                     // 성공
    successCount++;
    combo++;
    const steps = (distance <= 4 ? 3 : 2) + (combo > 1 ? 1 : 0);
    move(steps);
    $("message").textContent = `${distance <= 4 ? "완벽해요" : "성공"}! ${steps}칸 전진`;
    if (checkWin()) return;
    setTimeout(successCount % 2 === 0 ? openChest : next, 1100);
  } else {                                  // 실패
    combo = 0;
    move(-1);
    scream();
    showOverlay("👹", "살인마다!!", "1칸 뒤로 도망칩니다.", "도망치기", next, "killer");
  }
}

// ===== 6. 이동 =====
function move(steps) {
  const p = players[turn];
  p.pos = Math.max(0, Math.min(p.pos + steps, routes[p.route].length - 1));
  // 뒤로 밀려 갈림길 전으로 가면 원래 길로 되돌리기
  if (p.route === "center" && p.pos < 8) p.route = "right";
  if ((p.route === "right" && p.pos < 5) || (p.route === "left" && p.pos < 10)) p.route = "outer";
  // 모서리나 가운데에 딱 멈추면 지름길로 바꾸기
  const here = routes[p.route][p.pos];
  if (p.route === "outer" && here === 5) p.route = "right";
  else if (p.route === "outer" && here === 10) p.route = "left";
  else if (p.route === "right" && here === 22) p.route = "center";
  update();
}

function checkWin() {
  const p = players[turn];
  if (routes[p.route][p.pos] !== EXIT) return false;
  setTimeout(() => showOverlay("🚪", `${p.name} 탈출 성공!`, "폐교를 빠져나왔습니다.",
    "다시 하기", () => location.reload()), 800);
  return true;
}

// ===== 7. 보물상자 =====
function openChest() {
  showOverlay("📦", "보물상자 발견!", "열어 보시겠어요?", "상자 열기", () => {
    if (Math.random() < 1 / 3) {            // 행운 1/3
      move(3);
      if (checkWin()) return;
      showOverlay("🗝️", "행운의 열쇠!", "탈출구로 3칸 더 갑니다.", "계속하기", next);
    } else {                                // 꽝 2/3
      showOverlay("🕸️", "꽝", "거미줄뿐입니다.", "계속하기", next);
    }
  });
}

// ===== 8. 다음 기회 또는 다음 사람 =====
function next() {
  if (chances > 0) return startGauge(`남은 기회 ${chances}번`);

  if (players.length === 1) {
    // 혼자일 때: 5초 기다리기
    let left = 5;
    $("message").textContent = `숨을 고르는 중... ${left}초`;
    const timer = setInterval(() => {
      left--;
      $("message").textContent = `숨을 고르는 중... ${left}초`;
      if (left === 0) { clearInterval(timer); startTurn(); }
    }, 1000);
  } else {
    // 여럿일 때: 다른 사람이 모두 한 뒤에 내 차례가 옵니다
    turn = (turn + 1) % players.length;
    update();
    showOverlay("🔦", `${players[turn].name} 차례`,
      "기기를 넘겨주세요. 다른 사람은 차례를 기다립니다.", "준비됐어요", startTurn);
  }
}

// ===== 9. 알림창과 비명 소리 =====
function showOverlay(icon, title, text, buttonText, onClick, type = "") {
  $("overlay").className = type;
  $("overlayIcon").textContent = icon;
  $("overlayTitle").textContent = title;
  $("overlayText").textContent = text;
  $("overlayButton").textContent = buttonText;
  $("overlayButton").onclick = () => { $("overlay").hidden = true; onClick(); };
  $("overlay").hidden = false;
}

// 소리 파일 없이 브라우저가 직접 소리를 만듭니다
let audio;
function scream() {
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return;
  audio = audio || new Ctx();
  const osc = audio.createOscillator(), volume = audio.createGain();
  const now = audio.currentTime;
  osc.type = "sawtooth";
  osc.frequency.setValueAtTime(900, now);
  osc.frequency.exponentialRampToValueAtTime(80, now + 0.7);
  volume.gain.setValueAtTime(0.2, now);
  volume.gain.exponentialRampToValueAtTime(0.001, now + 0.7);
  osc.connect(volume).connect(audio.destination);
  osc.start(now);
  osc.stop(now + 0.7);
}

// ===== 10. 버튼과 스페이스바 =====
$("actionButton").onclick = stopGauge;
document.addEventListener("keydown", (e) => {
  if (e.code === "Space" && playing) {
    e.preventDefault();
    if (!e.repeat) stopGauge();
  }
});

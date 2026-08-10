// ============================================================
// Drift — front-end logic (clock + countdown-to-a-target-time)
// ============================================================
import { getCurrentWindow, LogicalSize, LogicalPosition } from "@tauri-apps/api/window";

const $ = (sel) => document.querySelector(sel);

const els = {
  viewClock: $("#view-clock"),
  viewTimer: $("#view-timer"),
  digits: Array.from(document.querySelectorAll("#view-timer .digit")),
  valueSub: $("#value-sub"),
  subSep: $("#sub-sep"),
  subVal: $("#sub-val"),
  html: document.documentElement,
  screen: document.querySelector(".screen"),
  timeArea: document.querySelector("#time-area"),
  timeStack: document.querySelector("#time-stack"),
  stepper: $("#stepper"),
  stepBtns: Array.from(document.querySelectorAll(".step-btn")),
  menu: $("#context-menu"),
  grip: $("#resize-grip"),
  indMode: $("#ind-mode"),
  btnStart: $("#btn-start"),
  btnReset: $("#btn-reset"),
};

let appWindow = null;
try {
  appWindow = getCurrentWindow();
} catch {
  appWindow = null;
}

// ============================================================
// Preferences
// ============================================================
const STORE_KEY = "drift.prefs.v7";

function defaultTargetMin() {
  const d = new Date();
  const cur = d.getHours() * 60 + d.getMinutes();
  return (Math.floor(cur / 60) + 1) * 60 % 1440; // next hour on the clock
}

const DEFAULT_PREFS = {
  theme: "dark",
  pinned: true,
  targetMin: defaultTargetMin(), // chosen target time-of-day, 0..1439
};

function loadPrefs() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    return raw ? { ...DEFAULT_PREFS, ...JSON.parse(raw) } : { ...DEFAULT_PREFS };
  } catch {
    return { ...DEFAULT_PREFS };
  }
}
function savePrefs() {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(prefs)); } catch { /* ignore */ }
}
let prefs = loadPrefs();

// ============================================================
// Mode state: 'clock' | 'timer'
// ============================================================
let mode = "clock";

// Countdown timer state.
//  phase:    'idle' | 'running' | 'paused' | 'finished'
//  setting:  true while a digit is being edited (digit blinking)
//  setPos:   selected digit 0..3 = H1 H2 M1 M2, -1 when not setting
//  targetMin:chosen target time-of-day (minutes, 0..1439)
//  endAt:    absolute wall-clock ms the running countdown reaches zero
//  remainMs: remaining ms while paused
//  rafId:    render loop handle
const tmr = {
  phase: "idle",
  setting: false,
  setPos: -1,
  targetMin: clampTarget(prefs.targetMin),
  endAt: 0,
  remainMs: 0,
  rafId: 0,
};

function clampTarget(min) {
  const n = Math.round(Number(min));
  if (!Number.isFinite(n)) return 0;
  return ((n % 1440) + 1440) % 1440;
}

const pad = (n) => String(n).padStart(2, "0");

// ============================================================
// Rendering
// ============================================================
function renderClock() {
  const d = new Date();
  els.viewClock.textContent = `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  els.subSep.textContent = ":";
  els.subVal.textContent = pad(d.getSeconds());
}

// Write HH:MM into the 4 timer digits.
function writeTimerDigits(h, m) {
  const hh = pad(Math.min(23, Math.max(0, h)));
  const mm = pad(Math.min(59, Math.max(0, m)));
  els.digits[0].textContent = hh[0];
  els.digits[1].textContent = hh[1];
  els.digits[2].textContent = mm[0];
  els.digits[3].textContent = mm[1];
}

function showClockView() {
  els.viewClock.hidden = false;
  els.viewTimer.hidden = true;
  els.timeStack.classList.remove("is-editable");
  els.stepper.hidden = true;
}
function showTimerView() {
  els.viewClock.hidden = true;
  els.viewTimer.hidden = false;
}

// Render the target time (idle / setting / finished) into the timer digits.
function renderTarget() {
  const h = Math.floor(tmr.targetMin / 60);
  const m = tmr.targetMin % 60;
  writeTimerDigits(h, m);
  els.subSep.textContent = "";
  els.subVal.textContent = "";
}

// Render remaining time as HH:MM with :SS in the sub slot.
function renderRemaining(ms) {
  const clamped = Math.max(0, ms);
  const totalSec = Math.floor(clamped / 1000);
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor(totalSec / 60) % 60;
  const s = totalSec % 60;
  writeTimerDigits(h, m);
  els.subSep.textContent = ":";
  els.subVal.textContent = pad(s);
}

function renderTimer() {
  if (tmr.phase === "running") {
    const ms = tmr.endAt - Date.now();
    if (ms <= 0) {
      renderRemaining(0);
      timerFinish();
    } else {
      renderRemaining(ms);
    }
  } else if (tmr.phase === "paused") {
    renderRemaining(tmr.remainMs);
  } else {
    renderTarget();
  }
  updateSelection();
  updateStepperVisibility();
}

function updateSelection() {
  const editable = mode === "timer"
    && (tmr.setting || tmr.phase === "idle" || tmr.phase === "finished");
  els.timeStack.classList.toggle("is-editable", editable);
  els.digits.forEach((el, i) =>
    el.classList.toggle("is-selected", tmr.setting && i === tmr.setPos));
}

function updateStepperVisibility() {
  // stepper is only meaningful when a digit can be adjusted
  const show = mode === "timer"
    && (tmr.setting || tmr.phase === "idle" || tmr.phase === "finished");
  els.stepper.hidden = !show;
}

function render() {
  if (mode === "clock") renderClock();
  else renderTimer();
}

// ============================================================
// Clock tick — aligned to wall-clock second
// ============================================================
let clockTimer = 0;
function startClock() {
  renderClock();
  const delay = 1000 - (Date.now() % 1000);
  setTimeout(() => {
    if (mode === "clock") render();
    clockTimer = setInterval(() => { if (mode === "clock") render(); }, 1000);
  }, delay);
}

// ============================================================
// Countdown loop
// Display precision is 1s, so we don't need 60fps — repaint at ~5fps
// and only touch the DOM when the shown seconds actually change.
// ============================================================
let lastPaintedSec = -1;

// Returns false if the countdown finished during this paint.
function paintRunning() {
  if (tmr.phase !== "running") return false;
  const ms = tmr.endAt - Date.now();
  if (ms <= 0) {
    renderRemaining(0);
    timerFinish();
    return false;
  }
  const totalSec = Math.ceil(ms / 1000);
  if (totalSec !== lastPaintedSec) {
    lastPaintedSec = totalSec;
    renderRemaining(ms);
  }
  return true;
}

function timerLoop() {
  if (tmr.phase !== "running") return;
  if (tmr.rafId) clearTimeout(tmr.rafId);
  if (document.hidden) {
    // skip DOM writes while hidden, but still detect completion so the
    // finish alert fires even when the window is sent to the tray
    if (Date.now() >= tmr.endAt) { renderRemaining(0); timerFinish(); return; }
  } else if (!paintRunning()) {
    return; // finished
  }
  tmr.rafId = setTimeout(timerLoop, 200);
}

function stopTimerLoop() {
  if (tmr.rafId) { clearTimeout(tmr.rafId); tmr.rafId = 0; }
}

// Repaint immediately when the window becomes visible again.
document.addEventListener("visibilitychange", () => {
  if (document.hidden || tmr.phase !== "running") return;
  lastPaintedSec = -1;
  paintRunning();
});

// Absolute ms of the next occurrence of targetMin (today, or tomorrow if passed).
function nextOccurrence(targetMin, from = new Date()) {
  const d = new Date(from);
  d.setSeconds(0, 0);
  d.setHours(0, 0, 0, 0);
  d.setMinutes(targetMin);
  if (d.getTime() <= from.getTime()) d.setDate(d.getDate() + 1);
  return d.getTime();
}

function timerStart() {
  if (mode === "clock") setMode("timer");
  if (tmr.phase === "running") return;
  // starting from idle/finished uses the target; from paused uses remainMs
  if (tmr.phase !== "paused") {
    tmr.endAt = nextOccurrence(tmr.targetMin);
  } else {
    tmr.endAt = Date.now() + tmr.remainMs;
  }
  tmr.phase = "running";
  lastPaintedSec = -1;
  els.screen.classList.remove("is-finished");
  timerLoop();
  updateButtons();
}

function timerPause() {
  if (tmr.phase !== "running") return;
  tmr.remainMs = Math.max(0, tmr.endAt - Date.now());
  tmr.phase = "paused";
  stopTimerLoop();
  lastPaintedSec = -1;
  renderTimer();
  updateButtons();
}

function timerResume() {
  if (tmr.phase !== "paused") return;
  tmr.phase = "running";
  tmr.endAt = Date.now() + tmr.remainMs;
  lastPaintedSec = -1;
  timerLoop();
  updateButtons();
}

function timerReset() {
  if (tmr.phase === "running") return;
  tmr.phase = "idle";
  tmr.remainMs = 0;
  stopTimerLoop();
  lastPaintedSec = -1;
  els.screen.classList.remove("is-finished");
  renderTimer();
  updateButtons();
}

function timerFinish() {
  if (tmr.phase !== "running") return;
  tmr.phase = "finished";
  tmr.remainMs = 0;
  stopTimerLoop();
  lastPaintedSec = -1;
  renderTarget();
  els.screen.classList.add("is-finished");
  playFinishBeep();
  if (mode !== "timer") setMode("timer");
  updateButtons();
}

function setMode(next) {
  if (next === mode) return;
  if (mode === "timer") exitSetting(false);
  mode = next;
  els.indMode.textContent = mode === "clock" ? "CLK" : "TMR";
  els.timeArea.title = mode === "clock"
    ? "当前时间（24小时制）"
    : "倒计时：选择一个目标时刻，到点提醒";
  if (mode === "timer") {
    showTimerView();
    if (tmr.phase === "running") { lastPaintedSec = -1; timerLoop(); }
    else renderTimer();
  } else {
    // keep a running countdown looping in the background so it can still
    // fire the finish alert on time; the loop is cheap (~5fps, DOM writes
    // only when the displayed second changes, into hidden nodes).
    if (tmr.phase === "running") timerLoop();
    if (tmr.phase === "finished") els.screen.classList.remove("is-finished");
    showClockView();
    renderClock();
  }
  updateButtons();
}

// ============================================================
// Buttons
// ============================================================
function updateButtons() {
  if (mode === "timer") {
    if (tmr.setting) {
      els.btnStart.textContent = "START";
      els.btnStart.classList.remove("is-active");
      els.btnReset.textContent = "NEXT ▶";
      els.btnReset.classList.remove("is-disabled");
    } else if (tmr.phase === "running") {
      els.btnStart.textContent = "PAUSE";
      els.btnStart.classList.add("is-active");
      els.btnReset.textContent = "RESET";
      els.btnReset.classList.add("is-disabled");
    } else if (tmr.phase === "paused") {
      els.btnStart.textContent = "RESUME";
      els.btnStart.classList.remove("is-active");
      els.btnReset.textContent = "RESET";
      els.btnReset.classList.remove("is-disabled");
    } else {
      els.btnStart.textContent = "START";
      els.btnStart.classList.remove("is-active");
      els.btnReset.textContent = "SET";
      els.btnReset.classList.remove("is-disabled");
    }
  } else {
    els.btnStart.textContent = "START";
    els.btnStart.classList.remove("is-active");
    els.btnReset.textContent = "RESET";
    els.btnReset.classList.remove("is-disabled");
  }
}

// ============================================================
// Finish sound — three short beeps via Web Audio
// ============================================================
let audioCtx = null;
function playFinishBeep() {
  try {
    if (!audioCtx) {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (!Ctor) return;
      audioCtx = new Ctor();
    }
    if (audioCtx.state === "suspended") audioCtx.resume().catch(() => {});
    const now = audioCtx.currentTime;
    for (let i = 0; i < 3; i++) {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = "square";
      osc.frequency.value = 1760;
      const t0 = now + i * 0.22;
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.exponentialRampToValueAtTime(0.18, t0 + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.15);
      osc.connect(gain).connect(audioCtx.destination);
      osc.start(t0);
      osc.stop(t0 + 0.17);
    }
  } catch { /* audio is best-effort */ }
}

// ============================================================
// Digit setting — pick an exact target HH:MM (24-hour)
// ============================================================
// per-digit maxima for H1 H2 M1 M2; H2 depends on H1 (handled in bumpDigit)
function enterSetting() {
  if (tmr.phase === "running") return;
  if (tmr.phase === "finished") {
    tmr.phase = "idle";
    els.screen.classList.remove("is-finished");
  }
  if (tmr.phase === "paused") {
    tmr.phase = "idle";
    tmr.remainMs = 0;
  }
  tmr.setting = true;
  tmr.setPos = 0;
  showTimerView();
  renderTimer();
  updateButtons();
}

// commit = false: discard the edit
function exitSetting(commit) {
  if (!tmr.setting) return;
  if (commit) commitTarget();
  tmr.setting = false;
  tmr.setPos = -1;
  updateSelection();
  updateStepperVisibility();
  updateButtons();
}

function confirmSetting() {
  if (!tmr.setting) return;
  commitTarget();
  tmr.setting = false;
  tmr.setPos = -1;
  updateSelection();
  updateStepperVisibility();
  updateButtons();
}

function commitTarget() {
  tmr.targetMin = clampTarget(tmr.targetMin);
  prefs.targetMin = tmr.targetMin;
  savePrefs();
}

function getDigits(min) {
  const h = Math.floor(min / 60);
  const m = min % 60;
  return [Math.floor(h / 10), h % 10, Math.floor(m / 10), m % 10];
}
function setDigits(d) {
  // guard hour: if H1==2, H2 must be 0..3
  if (d[0] >= 2 && d[1] > 3) d[1] = 3;
  const hh = d[0] * 10 + d[1];
  const mm = d[2] * 10 + d[3];
  tmr.targetMin = clampTarget(hh * 60 + mm);
}

function bumpDigit(pos, dir) {
  const d = getDigits(tmr.targetMin);
  const max = pos === 1 && d[0] >= 2 ? 3 : DIGIT_MAX[pos];
  d[pos] = (d[pos] + dir + (max + 1)) % (max + 1);
  setDigits(d);
  renderTarget();
  updateSelection();
}
const DIGIT_MAX = [2, 9, 5, 9];

function selectDigit(pos) {
  if (!tmr.setting) return;
  tmr.setPos = pos;
  updateSelection();
}

function nextDigit() {
  if (!tmr.setting) return;
  tmr.setPos = (tmr.setPos + 1) % 4;
  updateSelection();
}

// ============================================================
// Theme / pin
// ============================================================
const THEMES = ["dark", "white", "graphite"];

function applyTheme(theme) {
  if (!THEMES.includes(theme)) theme = "dark";
  els.html.setAttribute("data-theme", theme);
  els.menu.querySelectorAll('[data-check="theme"]').forEach((mark) => {
    const item = mark.closest(".menu-item");
    mark.classList.toggle("active", item?.dataset.theme === theme);
  });
  prefs.theme = theme;
  savePrefs();
}

async function applyPinned(pinned) {
  prefs.pinned = pinned;
  savePrefs();
  const mark = els.menu.querySelector('[data-check="pinned"]');
  if (mark) mark.classList.toggle("active", pinned);
  if (appWindow) {
    try { await appWindow.setAlwaysOnTop(pinned); } catch (e) { console.warn(e); }
  }
}

// ============================================================
// Context menu
// ============================================================
function showMenu(x, y) {
  els.menu.hidden = false;
  const rect = els.menu.getBoundingClientRect();
  els.menu.style.left = `${Math.min(x, window.innerWidth - rect.width - 4)}px`;
  els.menu.style.top = `${Math.min(y, window.innerHeight - rect.height - 4)}px`;
}
function hideMenu() { els.menu.hidden = true; }

els.screen.addEventListener("contextmenu", (e) => { e.preventDefault(); showMenu(e.clientX, e.clientY); });
document.addEventListener("mousedown", (e) => {
  if (!els.menu.hidden && !els.menu.contains(e.target)) hideMenu();
});
window.addEventListener("blur", hideMenu);

els.menu.addEventListener("click", async (e) => {
  const item = e.target.closest(".menu-item");
  if (!item) return;
  hideMenu();
  if (item.dataset.theme) { applyTheme(item.dataset.theme); return; }
  switch (item.dataset.action) {
    case "toggle-pin": await applyPinned(!prefs.pinned); break;
    case "reset-window": resetWindow(); break;
    case "hide":
      if (appWindow) { try { await appWindow.hide(); } catch { /* noop */ } }
      break;
    case "quit":
      if (appWindow) { try { await appWindow.destroy(); } catch { /* noop */ } }
      else window.close();
      break;
  }
});

els.screen.addEventListener("dblclick", (e) => { e.preventDefault(); e.stopPropagation(); });

// Window dragging: a CSS -webkit-app-region:drag surface swallows right-clicks
// in the transparent WebView2 window (context menu only opens sometimes), so we
// drive dragging manually on left press instead. Buttons / stepper / grip / the
// editable digits keep their own behavior and are excluded here.
els.screen.addEventListener("mousedown", (e) => {
  if (e.button !== 0) return; // left button only; right is for the context menu
  if (e.target.closest("button, .stepper, .resize-grip, .context-menu")) return;
  if (e.target.closest(".is-editable .digit")) return;
  if (!appWindow) return;
  appWindow.startDragging().catch(() => {});
});

// ============================================================
// On-screen LCD buttons
// ============================================================
document.querySelector(".screen-footer").addEventListener("click", (e) => {
  const btn = e.target.closest(".lcd-btn");
  if (!btn || btn.classList.contains("is-disabled")) return;
  switch (btn.dataset.action) {
    case "theme": {
      const i = THEMES.indexOf(prefs.theme);
      applyTheme(THEMES[(i + 1) % THEMES.length]);
      break;
    }
    case "mode":
      setMode(mode === "clock" ? "timer" : "clock");
      break;
    case "start":
      if (mode === "clock") {
        setMode("timer");
        if (tmr.setting) confirmSetting();
        timerStart();
      } else if (tmr.setting) {
        confirmSetting();
        timerStart();
      } else if (tmr.phase === "running") {
        timerPause();
      } else if (tmr.phase === "paused") {
        timerResume();
      } else {
        timerStart();
      }
      break;
    case "reset":
      if (mode !== "timer") {
        setMode("timer");
        enterSetting();
      } else if (tmr.setting) {
        nextDigit();
      } else if (tmr.phase === "running") {
        break; // disabled while running
      } else if (tmr.phase === "paused") {
        timerReset();
      } else {
        enterSetting();
      }
      break;
  }
});

// click a digit to select it (enters setting if needed)
els.viewTimer.addEventListener("click", (e) => {
  const digit = e.target.closest(".digit");
  if (!digit || mode !== "timer") return;
  if (tmr.phase === "running") return;
  if (!tmr.setting) enterSetting();
  selectDigit(Number(digit.dataset.pos));
});

// ============================================================
// Stepper buttons (▲▼) — click + press-and-hold repeat
// ============================================================
let repeatTimer = 0, repeatInterval = 0, repeatDir = 0;
function armRepeat(btn, dir) {
  if (mode !== "timer" || tmr.phase === "running") return;
  if (!tmr.setting) enterSetting();
  repeatDir = dir;
  btn.classList.add("is-armed");
  bumpDigit(tmr.setPos, dir);
  repeatTimer = window.setTimeout(() => {
    repeatInterval = window.setInterval(() => bumpDigit(tmr.setPos, repeatDir), 60);
  }, 380);
}
function disarmRepeat() {
  if (repeatTimer) { clearTimeout(repeatTimer); repeatTimer = 0; }
  if (repeatInterval) { clearInterval(repeatInterval); repeatInterval = 0; }
  repeatDir = 0;
  els.stepBtns.forEach((b) => b.classList.remove("is-armed"));
}
els.stepper.addEventListener("pointerdown", (e) => {
  const btn = e.target.closest(".step-btn");
  if (!btn) return;
  e.preventDefault();
  btn.setPointerCapture?.(e.pointerId);
  armRepeat(btn, Number(btn.dataset.step));
});
els.stepper.addEventListener("pointerup", disarmRepeat);
els.stepper.addEventListener("pointercancel", disarmRepeat);
els.stepper.addEventListener("pointerleave", disarmRepeat);

// ============================================================
// Wheel — one notch = one digit step (accumulated threshold)
// ============================================================
let wheelAccum = 0;
els.timeStack.addEventListener(
  "wheel",
  (e) => {
    if (mode !== "timer" || tmr.phase === "running") return;
    e.preventDefault();
    if (!tmr.setting) enterSetting();
    wheelAccum += e.deltaY;
    const threshold = 40; // one notch ~= one bump
    while (wheelAccum >= threshold) { bumpDigit(tmr.setPos, -1); wheelAccum -= threshold; }
    while (wheelAccum <= -threshold) { bumpDigit(tmr.setPos, 1); wheelAccum += threshold; }
  },
  { passive: false }
);

async function resetWindow() {
  if (!appWindow) return;
  try {
    await appWindow.setPosition(new LogicalPosition(100, 100));
    await appWindow.setSize(new LogicalSize(360, 180));
  } catch (err) { console.warn(err); }
}

// ============================================================
// Resize grip — fixed 2:1 ratio
// ============================================================
const RATIO = 2, MIN_W = 170, MAX_W = 640;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

if (appWindow) {
  let active = false, armed = false;
  let sx = 0, sy = 0, sw0 = 0, factor = 1;
  let pendingW = 0, rafQueued = false;

  const applySize = () => {
    rafQueued = false;
    const w = Math.round(clamp(pendingW, MIN_W, MAX_W));
    appWindow.setSize(new LogicalSize(w, Math.round(w / RATIO))).catch(() => {});
  };
  const scheduleApply = (w) => {
    pendingW = w;
    if (!rafQueued) {
      rafQueued = true;
      requestAnimationFrame(applySize);
    }
  };

  els.grip.addEventListener("mousedown", async (e) => {
    e.preventDefault(); e.stopPropagation();
    factor = await appWindow.scaleFactor();
    const size = await appWindow.outerSize();
    sw0 = size.width / factor;
    sx = e.screenX; sy = e.screenY;
    active = true; armed = false;
  });
  window.addEventListener("mousemove", (e) => {
    if (!active) return;
    const dx = (e.screenX - sx) / factor;
    const dy = (e.screenY - sy) / factor;
    // require a few pixels of movement before resizing — avoids accidental
    // triggers when the user just clicks/releases near the grip
    if (!armed) {
      if (Math.hypot(dx, dy) < 3) return;
      armed = true;
    }
    // Project the cursor displacement onto the window's diagonal so the
    // 2:1 ratio is held with one continuous formula (no horizontal/vertical
    // mode switch that causes the size to jump near the boundary).
    const proj = (dx * RATIO + dy) / (RATIO * RATIO + 1);
    scheduleApply(sw0 + proj * RATIO);
  });
  window.addEventListener("mouseup", () => { active = false; armed = false; });
}

// ============================================================
// Boot
// ============================================================
applyTheme(prefs.theme);
applyPinned(prefs.pinned);
showClockView();
els.indMode.textContent = "CLK";
els.timeArea.title = "当前时间（24小时制）";
updateButtons();
startClock();

// Basic spin-the-wheel implementation with add/remove names and localStorage

// Prefer the large wheel canvas if present (new UI). Fallback to the original small wheel.
const canvas = document.getElementById('wheel-large') || document.getElementById('wheel');
const ctx = canvas && canvas.getContext ? canvas.getContext('2d') : null;
const spinBtn = document.getElementById('spin-button');
const spinLargeBtn = document.getElementById('spin-large');
const trollLargeBtn = document.getElementById('troll-large');
const randomizeBtn = document.getElementById('randomize-button');
const randomizeLargeBtn = document.getElementById('randomize-large');
const clearBtn = document.getElementById('clear-button');
const addBtn = document.getElementById('add-button');
const nameInput = document.getElementById('name-input');
const namesListEl = document.getElementById('names-list');
const addBtnLarge = document.getElementById('add-button-large');
const nameInputLarge = document.getElementById('name-input-large');
const namesNotebookElLarge = document.getElementById('names-notebook-large');
const resultNameEl = document.getElementById('result-name');
const samples = document.querySelectorAll('.sample');

const timeModeEl = document.getElementById('time-mode');
const timeStartBtn = document.getElementById('time-start');
const countdownDisplay = document.getElementById('countdown-display');
const timePickedEl = document.getElementById('time-picked');

const paletteNote = document.getElementById('palette-note');

const camModeEl = document.getElementById('cam-mode');
// camera element aliases: support older ids (cam-*) and newer ids (camera-*)
const camVideo = document.getElementById('camera-video') || document.getElementById('cam-video');
const camStartBtn = document.getElementById('camera-start') || document.getElementById('cam-start');
const camStopBtn = document.getElementById('camera-stop') || document.getElementById('cam-stop');
const camCaptureBtn = document.getElementById('camera-capture') || document.getElementById('cam-capture');
const camFlipBtn = document.getElementById('camera-flip');
const camMirrorBtn = document.getElementById('camera-mirror');
const camCountdownInput = document.getElementById('camera-countdown');
const camOverlay = document.getElementById('camera-overlay');
const camResultEl = document.getElementById('camera-result');
const camZoomBtn = document.getElementById('cam-zoom') || document.getElementById('camera-zoom');
const camFocus = document.getElementById('cam-focus');
let camStream = null;
let camFacing = 'user';
let camMirrored = true;

// Winner overlay elements
const winnerOverlay = document.getElementById('winner-overlay');
const winnerText = document.getElementById('winner-text');
const confettiContainer = document.getElementById('confetti-container');
const pointerEl = document.querySelector('.pointer');

const STORAGE_KEY = 'wheelNames_v1';
let names = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
if (!Array.isArray(names)) names = [];

let rotation = 0; // radians
let spinning = false;
let angularVelocity = 0;
let lastSelectedIndex = -1;

const MODES = {
    WHEEL: 'wheel',
    TIME: 'time',
    PALETTE: 'palette',
    CAMERA: 'camera'
};

let currentMode = null;
let shakeTimer = 3; // default shake time in seconds

// Random color for winner text
function getRandomColor() {
  const colors = [
    '#FF5252', '#FF1744', '#FF6E40', '#FFC107', '#FFEA00',
    '#76FF03', '#00FF00', '#00BCD4', '#2196F3', '#1E90FF',
    '#7B1FA2', '#9C27B0', '#E91E63', '#FF00FF', '#00FFE0'
  ];
  return colors[Math.floor(Math.random() * colors.length)];
}

// Confetti animation
function createConfetti() {
  confettiContainer.innerHTML = '';
  for (let i = 0; i < 50; i++) {
    const conf = document.createElement('div');
    conf.className = 'confetti';
    conf.style.left = Math.random() * 100 + '%';
    conf.style.background = getRandomColor();
    conf.style.width = (Math.random() * 10 + 5) + 'px';
    conf.style.height = (Math.random() * 10 + 5) + 'px';
    conf.style.animationDuration = (Math.random() * 2 + 2) + 's';

    conf.style.borderRadius = Math.random() > 0.5 ? '50%' : '0';
    confettiContainer.appendChild(conf);
  }

}

// Show big winner display
function showWinner(name) {
  if (!winnerOverlay || !winnerText) return;
  // Use the big overlay to show an animated reveal of the winner name
  // Animate letters using the animateWinnerReveal helper (also shows confetti)
  animateWinnerReveal(name);
}

// create and play a letter-by-letter animation using one of several variants
function animateWinnerReveal(name) {
  if (!winnerOverlay) return;
  // ensure confetti accompanies the reveal
  createConfetti();
  // build container
  const cont = document.createElement('div');
  cont.className = 'winner-reveal';
  // pick one of 10 animation variants
  const variant = Math.floor(Math.random() * 10) + 1; // 1..10
  cont.classList.add(`anim-${variant}`);
  // split into letters and wrap
  const letters = String(name).split('');
  letters.forEach((ch, i) => {
    const span = document.createElement('span');
    span.className = 'letter';
    span.textContent = ch === ' ' ? '\u00A0' : ch;
    // stagger via inline style delay
    span.style.animationDelay = `${i * 70}ms`;
    cont.appendChild(span);
  });
  const holder = document.createElement('div');
  holder.className = 'winner-overlay';
  holder.appendChild(cont);
  document.body.appendChild(holder);
  // remove after animation completes (allow max 3s)
  setTimeout(() => {
    try { holder.remove(); } catch (e) {}
    confettiContainer.innerHTML = '';
  }, 3000);
}

// Animate a winner by finding their list item in the Time names list and
// performing the same letter-by-letter animation in-place. Returns true if animated.
function animateListItemWinner(name) {
  try {
    if (!timeNamesList) return false;
    const items = Array.from(timeNamesList.querySelectorAll('.name-item'));
    for (const li of items) {
      const span = li.querySelector('span');
      if (!span) continue;
      if ((span.textContent || '').trim() === String(name).trim()) {
        // wrap letters
        const text = span.textContent;
        span.innerHTML = '';
        const frag = document.createDocumentFragment();
        for (let i = 0; i < text.length; i++) {
          const ch = text[i] === ' ' ? '\u00A0' : text[i];
          const s = document.createElement('span');
          s.className = 'letter';
          s.textContent = ch;
          s.style.animationDelay = `${i * 70}ms`;
          frag.appendChild(s);
        }
        span.appendChild(frag);
        // apply winner styling and random animation variant
        li.classList.add('winner');
        const variant = Math.floor(Math.random() * 10) + 1;
        li.classList.add(`anim-${variant}`);
        // remove animation classes after it's done so item returns to normal (unless excluded later)
        setTimeout(() => { li.classList.remove(`anim-${variant}`); li.classList.remove('winner'); }, 3000);
        return true;
      }
    }
  } catch (e) { console.warn('animateListItemWinner failed', e); }
  return false;
}

// Add new DOM element references
const homeScreen = document.getElementById('home-screen');
const modeContainer = document.querySelector('.mode-container');
const spinStrength = document.getElementById('spin-strength');
const spinStrengthVal = document.getElementById('spin-strength-val');
const spinTargetInput = document.getElementById('spin-target');
const spinToIndexBtn = document.getElementById('spin-to-index');
const tickSoundToggle = document.getElementById('tick-sound-toggle');
const spinA11y = document.getElementById('spin-a11y');
const wheelHistoryEl = document.getElementById('wheel-history');
const timeShakeInput = document.getElementById('shake-duration');
const timeClockEl = document.getElementById('time-clock');
const timeHandMin = document.getElementById('time-hand-min');
const timeHandSec = document.getElementById('time-hand-sec');
const timeRandomizeBtn = document.getElementById('time-randomize-duration-btn');
const timeNameInput = document.getElementById('time-name-input');
const timeAddBtn = document.getElementById('time-add-btn');
const timeNamesList = document.getElementById('time-names-list');

// More Time Pick controls (wired to the redesigned UI)
const timePauseBtn = document.getElementById('time-pause');
const timeResetBtn = document.getElementById('time-reset');
const timeWinnerCountInput = document.getElementById('time-winner-count');
const timeSoundCheckbox = document.getElementById('time-sound');
const timeExcludeCheckbox = document.getElementById('time-exclude');
const timeImportTextarea = document.getElementById('time-import');
const timeImportBtn = document.getElementById('time-import-btn');
const timeSaveListBtn = document.getElementById('time-save-list');
// Removed DOM references for randomize/clear buttons (they were removed from HTML)
const timeRandomizeNamesBtn = null;
const timeClearNamesBtn = null;
const timeHistoryEl = document.getElementById('time-history');
const timeRingProgress = document.getElementById('time-ring-progress');
const timeRingText = document.getElementById('time-ring-text');

let timePickNames = [];

// Audio for tick sound
let audioCtx = null;
function ensureAudio(){
  if (audioCtx) return audioCtx;
  try { audioCtx = new (window.AudioContext || window.webkitAudioContext)(); } catch(e) { audioCtx = null; }
  return audioCtx;
}

function playTick(){
  if (!tickSoundToggle || !tickSoundToggle.checked) return;
  const ac = ensureAudio();
  if (!ac) return;
  const o = ac.createOscillator();
  const g = ac.createGain();
  o.type = 'square';
  o.frequency.value = 1800;
  g.gain.value = 0.0001;
  o.connect(g); g.connect(ac.destination);
  const now = ac.currentTime;
  g.gain.cancelScheduledValues(now);
  g.gain.setValueAtTime(0.0001, now);
  g.gain.linearRampToValueAtTime(0.12, now + 0.006);
  g.gain.exponentialRampToValueAtTime(0.001, now + 0.035);
  o.start(now);
  o.stop(now + 0.05);
}

// Winner history removed; we now reveal winners with animated name reveals.

// Time Pick name management
if (timeAddBtn && timeNameInput) {
  function addTimePickName(name) {
    const trimmed = String(name || '').trim();
    if (!trimmed) return;
    timePickNames.push(trimmed);
    renderTimePickNames();
    timeNameInput.value = '';
    timeNameInput.focus();
  }

  function removeTimePickName(i) {
    timePickNames.splice(i, 1);
    renderTimePickNames();
  }

  function renderTimePickNames() {
    timeNamesList.innerHTML = '';
    if (timePickNames.length === 0) {
      const li = document.createElement('li');
      li.textContent = 'No names yet. Add some.';
      li.style.opacity = '0.7';
      timeNamesList.appendChild(li);
      return;
    }
    timePickNames.forEach((n, i) => {
      const li = document.createElement('li');
      li.className = 'name-item';
      const span = document.createElement('span');
      span.textContent = n;
      const remove = document.createElement('button');
      remove.textContent = 'Remove';
      remove.className = 'remove-btn';
      remove.onclick = () => removeTimePickName(i);
      li.appendChild(span);
      li.appendChild(remove);
      timeNamesList.appendChild(li);
    });
  }

  timeAddBtn.addEventListener('click', () => addTimePickName(timeNameInput.value));
  timeNameInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') addTimePickName(timeNameInput.value);
  });
  renderTimePickNames();

  // Large notebook quick actions (plus and clear) if present
  try {
    const plusAct = document.getElementById('time-plus-action');
    const clearAct = document.getElementById('time-clear-action');
    if (plusAct) plusAct.addEventListener('click', () => { addTimePickName(timeNameInput.value || ''); if (!timeNameInput.value) timeNameInput.focus(); });
    if (clearAct) clearAct.addEventListener('click', () => { if (!confirm('Clear all Time Pick names?')) return; timePickNames = []; renderTimePickNames(); });
  } catch (e) {}
}

if (timeRandomizeBtn && timeShakeInput) {
  timeRandomizeBtn.addEventListener('click', () => {
    const randomDuration = Math.floor(Math.random() * 10) + 1; // 1-10
    timeShakeInput.value = randomDuration;
  });
}
const paletteWheel = document.getElementById('palette-wheel');

function save() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(names));
}

function addName(n) {
  const name = String(n || '').trim();
  if (!name) return;
  names.push(name);
  save();
  renderNames();
  drawWheel();
  // clear and focus both inputs if present
  if (nameInput) { nameInput.value = ''; nameInput.focus(); }
  if (nameInputLarge) { nameInputLarge.value = ''; }
}

function removeName(i) {
  names.splice(i, 1);
  save();
  renderNames();
  drawWheel();
}

function clearNames() {
  names = [];
  save();
  renderNames();
  drawWheel();
}

function renderNames() {
    namesListEl.innerHTML = '';
    if (names.length === 0) {
        const li = document.createElement('li');
        li.textContent = 'No names yet. Add some.';
        li.style.opacity = '0.7';
        namesListEl.appendChild(li);
        resultNameEl.textContent = '—';
      // keep the large notebook in sync
      renderNamesNotebookLarge();
      return;
    }
    names.forEach((n, i) => {
        const li = document.createElement('li');
        li.className = 'name-item';
        const span = document.createElement('span');
        span.textContent = n;
        const remove = document.createElement('button');
        remove.textContent = 'Remove';
        remove.className = 'remove-btn';
        remove.onclick = () => removeName(i);
        li.appendChild(span);
        li.appendChild(remove);
        namesListEl.appendChild(li);
    });
    // keep the large notebook in sync
    renderNamesNotebookLarge();
}

// Mirror names into the large-wheel notebook area so the simplified wheel screen can add/remove
function renderNamesNotebookLarge() {
  if (!namesNotebookElLarge) return;
  namesNotebookElLarge.innerHTML = '';
  if (names.length === 0) {
    const p = document.createElement('div');
    p.textContent = 'No names yet. Add some.';
    p.style.opacity = '0.7';
    namesNotebookElLarge.appendChild(p);
    return;
  }
  const ul = document.createElement('ul');
  ul.className = 'names-list';
  names.forEach((n, i) => {
    const li = document.createElement('li');
    li.className = 'name-item';
    const span = document.createElement('span'); span.textContent = n;
    const remove = document.createElement('button'); remove.textContent = 'Remove'; remove.className = 'remove-btn';
    remove.addEventListener('click', () => { removeName(i); });
    li.appendChild(span); li.appendChild(remove); ul.appendChild(li);
  });
  namesNotebookElLarge.appendChild(ul);
}

function generateColors(n){
  const colors = [];
  for (let i=0;i<n;i++){
    const hue = Math.round((360 * i) / n);
    colors.push(`hsl(${hue} 85% 55%)`);
  }
  return colors;
}

function drawWheel() {
  const colors = [
        '#FF5252', // Red
        '#4CAF50', // Green
        '#2196F3', // Blue
        '#FFC107', // Yellow
        '#9C27B0', // Purple
        '#FF9800', // Orange
        '#00BCD4', // Cyan
        '#E91E63'  // Pink
    ];

    // High-DPI handling: make the canvas backing store match device pixel ratio
    const ratio = window.devicePixelRatio || 1;
    const cssW = canvas.clientWidth || 500;
    const cssH = canvas.clientHeight || 500;
    if (canvas.width !== Math.round(cssW * ratio) || canvas.height !== Math.round(cssH * ratio)) {
      canvas.width = Math.round(cssW * ratio);
      canvas.height = Math.round(cssH * ratio);
      // scale drawing operations so we can work in CSS pixels below
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    }

    ctx.clearRect(0, 0, cssW, cssH);
    
    const anglePerSegment = (2 * Math.PI) / Math.max(1, names.length);
    
    for(let i = 0; i < names.length; i++) {
        // Draw segment
        ctx.beginPath();
        const cx = cssW/2;
        const cy = cssH/2;
        const radius = Math.min(cssW, cssH)/2 - 10;
        ctx.moveTo(cx, cy);
        ctx.arc(
          cx,
          cy,
          radius,
          i * anglePerSegment + rotation,
          (i + 1) * anglePerSegment + rotation
        );
        ctx.fillStyle = colors[i % colors.length];
        ctx.fill();
        ctx.stroke();
        
        // Draw text
        ctx.save();
        ctx.translate(cssW/2, cssH/2);
        ctx.rotate(i * anglePerSegment + anglePerSegment/2 + rotation);
        ctx.textAlign = "right";
        ctx.fillStyle = "#FFFFFF";
        // dynamic font sizing based on available arc length
        const maxTextWidth = radius - 36; // safe margin
        let fontSize = 16;
        ctx.font = `bold ${fontSize}px Arial`;
        while (fontSize > 10 && ctx.measureText(names[i]).width > maxTextWidth) {
          fontSize -= 1;
          ctx.font = `bold ${fontSize}px Arial`;
        }
        ctx.strokeStyle = 'rgba(0,0,0,0.5)';
        ctx.lineWidth = 3;
        ctx.strokeText(names[i], cssW/2 - 20, 6);
        ctx.fillText(names[i], cssW/2 - 20, 6);
        ctx.restore();
    }

    // If we have a last selected index (after a spin), highlight that segment
    if (lastSelectedIndex >= 0 && names.length > 0) {
      const cx = cssW/2;
      const cy = cssH/2;
      const radius = Math.min(cssW, cssH)/2 - 10;
      const start = lastSelectedIndex * anglePerSegment + rotation;
      const end = (lastSelectedIndex + 1) * anglePerSegment + rotation;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, radius + 6, start, end);
      ctx.closePath();
      ctx.fillStyle = 'rgba(0,0,0,0.15)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.9)';
      ctx.lineWidth = 3;
      ctx.stroke();
    }
}

function getSelectedIndex(){
  if (names.length === 0) return -1;
  const twoPi = Math.PI * 2;
  const slice = twoPi / names.length;
  const pointerAngle = -Math.PI / 2; // top-center pointer
  // angle of the wheel at the pointer (account for rotation)
  const angleAtPointer = ((pointerAngle - rotation) % twoPi + twoPi) % twoPi;
  const idx = Math.floor(angleAtPointer / slice) % names.length;
  return idx;
}

function animate(){
  if (!spinning) return;
  // compute previous segment and then update rotation so we can detect crossings
  const prevSegment = getSelectedIndex();
    rotation += angularVelocity * 0.98; // Apply damping to angular velocity
  angularVelocity *= 0.98;
  const newSegment = getSelectedIndex();
  if (newSegment !== prevSegment) {
    // small tick when crossing segment boundaries
    playTick();
  }
  if (Math.abs(angularVelocity) < 0.0005) {
    spinning = false;
    angularVelocity = 0;
    const idx = getSelectedIndex();
    // remember the index so we can visually highlight it on the wheel
    lastSelectedIndex = idx;
    // small pointer bounce to emphasize stop
    try { if (pointerEl) { pointerEl.classList.add('bounce'); setTimeout(()=> pointerEl.classList.remove('bounce'), 700); } } catch (e) {}
    if (idx >= 0 && names[idx]) {
      resultNameEl.textContent = names[idx];
      if (currentMode === 'palette') resultNameEl.textContent = names[idx] || 'color';
      // Show big winner with confetti (after snap completes)
      setTimeout(() => showWinner(names[idx]), 500);
    } else {
      resultNameEl.textContent = '—';
    }
    const twoPi = Math.PI*2;
    const slice = twoPi / Math.max(1, names.length);
    const pointerAngle = -Math.PI/2;
    const targetAngle = pointerAngle - ((idx * slice) + slice/2);
    const current = ((rotation % twoPi) + twoPi) % twoPi;
    let diff = (targetAngle - current);
    while (diff > Math.PI) diff -= twoPi;
    while (diff < -Math.PI) diff += twoPi;
    const snapDuration = 400;
    const start = performance.now();
    const startRot = rotation;
    function snap(now){
      const t = Math.min(1, (now - start)/snapDuration);
      const ease = 1 - Math.pow(1-t,3);
      rotation = startRot + diff*ease;
      drawWheel();
      if (t < 1) requestAnimationFrame(snap);
    }
    requestAnimationFrame(snap);
    return;
  }
  drawWheel();
  requestAnimationFrame(animate);
}

function startSpin() {
  if (spinning || names.length === 0) return;
  lastSelectedIndex = -1;
  let strength = 6;
  if (spinStrength && spinStrength.value) strength = parseFloat(spinStrength.value) || 6;
  const spins = strength + (Math.random() * 1.5 - 0.75);
    angularVelocity = (spins * Math.PI * 2) / 120 * 0.98; // Apply damping to initial angular velocity
  angularVelocity += (Math.random() - 0.5) * 0.02;
  spinning = true;
  requestAnimationFrame(animate);
}

if (spinBtn) spinBtn.addEventListener('click', startSpin);
if (spinLargeBtn) spinLargeBtn.addEventListener('click', startSpin);

// Troll spin: chaotic variant that shuffles/vibrates/throws random bursts during spin
function startTrollSpin() {
  if (spinning || names.length === 0) return;
  lastSelectedIndex = -1;
  // Choose a random target index to land on after the troll animation
  const targetIndex = Math.floor(Math.random() * names.length);
  const slice = (Math.PI * 2) / Math.max(1, names.length);
  const targetAngle = -((targetIndex * slice) + slice / 2);
  // add randomized full rotations so it spins a bit
  const rotations = 3 + Math.floor(Math.random() * 4); // 3..6 full turns
  const finalRotation = targetAngle - (Math.PI * 2) * rotations;

  const duration = 5000; // ms total
  const start = performance.now();
  const startRot = rotation;
  spinning = true;

  const canvasEl = canvas;
  const originalStyle = canvasEl ? {
    position: canvasEl.style.position || '',
    left: canvasEl.style.left || '',
    top: canvasEl.style.top || '',
    zIndex: canvasEl.style.zIndex || '',
    transform: canvasEl.style.transform || '',
    transition: canvasEl.style.transition || '',
    filter: canvasEl.style.filter || '',
    opacity: canvasEl.style.opacity || ''
  } : null;

  // overlay for visual effects
  const overlay = document.createElement('div');
  overlay.id = '__troll_overlay';
  overlay.style.position = 'fixed'; overlay.style.left = '0'; overlay.style.top = '0';
  overlay.style.width = '100%'; overlay.style.height = '100%'; overlay.style.pointerEvents = 'none';
  overlay.style.zIndex = 9998; overlay.style.opacity = '0'; document.body.appendChild(overlay);

  if (canvasEl) {
    canvasEl.style.position = 'fixed';
    canvasEl.style.left = '50%';
    canvasEl.style.top = '50%';
    canvasEl.style.transform = 'translate(-50%, -50%)';
    canvasEl.style.zIndex = 9999;
    canvasEl.style.transition = 'all 220ms linear';
  }

  // Different troll effects
  const effects = ['glitch','car','vanish','orbit'];
  const choice = effects[Math.floor(Math.random()*effects.length)];

  function finalize() {
    spinning = false;
    rotation = finalRotation;
    lastSelectedIndex = targetIndex;
    if (resultNameEl) resultNameEl.textContent = names[targetIndex] || '—';
    setTimeout(()=> showWinner(names[targetIndex]), 300);
    // restore styles
    if (canvasEl && originalStyle) {
      setTimeout(()=>{
        canvasEl.style.transition = originalStyle.transition || '';
        canvasEl.style.position = originalStyle.position || '';
        canvasEl.style.left = originalStyle.left || '';
        canvasEl.style.top = originalStyle.top || '';
        canvasEl.style.zIndex = originalStyle.zIndex || '';
        canvasEl.style.transform = originalStyle.transform || '';
        canvasEl.style.filter = originalStyle.filter || '';
        canvasEl.style.opacity = originalStyle.opacity || '';
        if (overlay && overlay.parentNode) overlay.parentNode.removeChild(overlay);
      }, 600);
    } else { if (overlay && overlay.parentNode) overlay.parentNode.removeChild(overlay); }
  }

  // Effect implementations (all run ~duration ms and call finalize at end)
  if (choice === 'glitch') {
    // similar to previous chaotic movement
    let prevSegment = getSelectedIndex();
    function step(now) {
      const tRaw = Math.min(1, (now - start) / duration);
      const ease = 1 - Math.pow(1 - tRaw, 3);
      const base = startRot + (finalRotation - startRot) * ease;
      const decay = 1 - tRaw;
      const chaotic = Math.sin(now / 60 * 8) * (0.9 * decay) + (Math.random() - 0.5) * (0.28 * decay);
      rotation = base + chaotic;
      const newSegment = getSelectedIndex(); if (newSegment !== prevSegment) { try{ playTick(); }catch(e){} prevSegment = newSegment; }
      // move randomly
      if (canvasEl && Math.random() < 0.18) {
        const vw = window.innerWidth, vh = window.innerHeight;
        const lx = Math.round(Math.random()*(vw-180)+90); const ty = Math.round(Math.random()*(vh-180)+90);
        canvasEl.style.left = lx + 'px'; canvasEl.style.top = ty + 'px';
        canvasEl.style.transform = `translate(-50%,-50%) rotate(${(Math.random()-0.5)*40*(decay)}deg) scale(${1 + (Math.random()-0.5)*0.25*decay})`;
        overlay.style.background = `linear-gradient(90deg, rgba(${Math.floor(Math.random()*255)},${Math.floor(Math.random()*255)},${Math.floor(Math.random()*255)},${0.08 + 0.2*decay}), transparent)`;
        overlay.style.opacity = String(0.2*decay + Math.random()*0.12);
      }
      drawWheel();
      if (tRaw < 1) requestAnimationFrame(step); else finalize();
    }
    requestAnimationFrame(step);

  } else if (choice === 'car') {
    // spin fast and slide left->right then disappear/reappear
    const endTime = start + duration;
    const vw = window.innerWidth; const wOff = 180;
    // start off-left
    if (canvasEl) { canvasEl.style.left = `-${wOff}px`; canvasEl.style.top = '50%'; }
    function drive(now) {
      const t = Math.min(1, (now - start)/(duration));
      // rotation: lots of fast spins early, ease out
      rotation = startRot + (finalRotation - startRot) * (1 - Math.pow(1 - t, 2)) + Math.sin(now/40)*0.4;
      // position along x
      if (canvasEl) {
        const x = Math.round(-wOff + (vw + wOff*2) * t);
        canvasEl.style.left = x + 'px';
        // tilt like a car
        const tilt = Math.sin(t*Math.PI*2)*12*(1-t);
        canvasEl.style.transform = `translate(-50%,-50%) rotate(${tilt}deg) scale(${1 - 0.05*t})`;
      }
      drawWheel();
      if (t < 1) requestAnimationFrame(drive);
      else {
        // vanish briefly
        if (canvasEl) { canvasEl.style.opacity = '0'; }
        setTimeout(()=>{
          // reappear center and finalize
          if (canvasEl) { canvasEl.style.left = '50%'; canvasEl.style.top = '50%'; canvasEl.style.opacity = '1'; canvasEl.style.transform = 'translate(-50%,-50%)'; }
          finalize();
        }, 260);
      }
    }
    requestAnimationFrame(drive);

  } else if (choice === 'vanish') {
    // scale up, flicker, disappear, teleport, then spin to final
    const mid = start + duration*0.5;
    let prevSegment = getSelectedIndex();
    function vanishStep(now) {
      const t = Math.min(1, (now - start)/(duration));
      if (canvasEl) {
        if (now < mid) {
          // scale up and flicker
          const s = 1 + 1.2 * (now - start)/(mid - start);
          canvasEl.style.transform = `translate(-50%,-50%) scale(${s}) rotate(${(Math.random()-0.5)*12}deg)`;
          canvasEl.style.filter = `blur(${3*(1 - t)}px) hue-rotate(${Math.floor(Math.random()*180)}deg)`;
        } else {
          // hidden and teleport
          canvasEl.style.opacity = '0';
          if (Math.random() < 0.02) {
            const vw = window.innerWidth, vh = window.innerHeight;
            const lx = Math.round(Math.random()*(vw-200)+100); const ty = Math.round(Math.random()*(vh-200)+100);
            canvasEl.style.left = lx + 'px'; canvasEl.style.top = ty + 'px';
          }
        }
      }
      rotation = startRot + (finalRotation - startRot) * t + Math.sin(now/50)*0.2;
      const newSeg = getSelectedIndex(); if (newSeg !== prevSegment) { try{ playTick(); }catch(e){} prevSegment = newSeg; }
      drawWheel();
      if (t < 1) requestAnimationFrame(vanishStep); else {
        if (canvasEl) { canvasEl.style.opacity = '1'; canvasEl.style.transform = 'translate(-50%,-50%)'; canvasEl.style.filter = ''; }
        finalize();
      }
    }
    requestAnimationFrame(vanishStep);

  } else { // orbit
    const cx = window.innerWidth/2, cy = window.innerHeight/2; const r = Math.min(cx,cy)*0.45;
    let prevSegment = getSelectedIndex();
    function orbitStep(now){
      const t = Math.min(1, (now - start)/(duration));
      const angle = t * Math.PI * 4; // two full orbits
      const x = Math.round(cx + Math.cos(angle)*(r*(1 - 0.3*t)));
      const y = Math.round(cy + Math.sin(angle)*(r*(1 - 0.3*t)));
      if (canvasEl) { canvasEl.style.left = x + 'px'; canvasEl.style.top = y + 'px'; canvasEl.style.transform = `translate(-50%,-50%) rotate(${angle*0.5}rad)`; }
      rotation = startRot + (finalRotation - startRot) * (1 - Math.pow(1 - t, 3));
      const newSeg = getSelectedIndex(); if (newSeg !== prevSegment) { try{ playTick(); }catch(e){} prevSegment = newSeg; }
      drawWheel();
      if (t < 1) requestAnimationFrame(orbitStep); else finalize();
    }
    requestAnimationFrame(orbitStep);
  }
}

if (trollLargeBtn) trollLargeBtn.addEventListener('click', startTrollSpin);

function randomizeNames() {
  for (let i = names.length - 1; i > 0; i--){
    const j = Math.floor(Math.random()*(i+1));
    [names[i], names[j]] = [names[j], names[i]];
  }
  save(); renderNames(); drawWheel();
}

if (randomizeBtn) randomizeBtn.addEventListener('click', randomizeNames);
if (randomizeLargeBtn) randomizeLargeBtn.addEventListener('click', randomizeNames);

// wire large-screen add controls
if (addBtnLarge && nameInputLarge) {
  addBtnLarge.addEventListener('click', () => addName(nameInputLarge.value));
  nameInputLarge.addEventListener('keydown', (e) => { if (e.key === 'Enter') addName(nameInputLarge.value); });
}

clearBtn.addEventListener('click', ()=>{
  if (!confirm('Clear all names?')) return;
  clearNames();
});

addBtn.addEventListener('click', ()=> addName(nameInput.value));
nameInput.addEventListener('keydown', (e)=>{
  if (e.key === 'Enter') addName(nameInput.value);
});

samples.forEach(btn=>{
  btn.addEventListener('click', ()=>{
    const list = btn.dataset.sample.split(',').map(s=>s.trim()).filter(Boolean);
    names = list.slice();
    save(); renderNames(); drawWheel();
  });
});

namesListEl.addEventListener('dblclick', (e)=>{
  const li = e.target.closest('li');
  if (!li) return;
  const children = Array.from(namesListEl.children);
  const index = children.indexOf(li);
  if (index >= 0) removeName(index);
});

// --- Home / mode switching ---
function switchMode(mode) {
    const homeScreen = document.getElementById('home-screen');
    const container = document.querySelector('.container');
    const modeContainers = document.querySelectorAll('.mode-container');

    // Set background based on mode. For 'wheel' we want the same blue-framed home look,
    // so use the home background instead of a wheel artwork.
    switch(mode) {
      case 'wheel':
        document.body.style.backgroundImage = "url('home-bg.png')";
        break;
      case 'time':
        document.body.style.backgroundImage = "url('Time-Pick.png')";
        break;
      case 'palette':
        document.body.style.backgroundImage = "url('palette.png')";
        break;
      case 'camera':
        document.body.style.backgroundImage = "url('Cam-Pick.png')";
        break;
      case 'home':
      default:
        document.body.style.backgroundImage = "url('home-bg.png')";
        break;
    }

    // Handle visibility
    const wheelScreen = document.getElementById('wheel-screen');
    if (mode === 'home') {
      // show with randomized transition from current visible root
      const currentRoot = (function(){
        const cand = [document.getElementById('intro-screen'), document.getElementById('wheel-screen'), document.querySelector('.container')];
        for (const el of cand) { if (!el) continue; const st = window.getComputedStyle(el); if (st.display !== 'none' && el !== homeScreen) return el; }
        return null;
      })();
      if (currentRoot && currentRoot !== homeScreen) {
        playRandomTransition(currentRoot, homeScreen);
      } else {
        homeScreen.style.display = 'flex';
        try { homeScreen.classList.add('play'); } catch(e){}
      }
      container.style.display = 'none';
      if (wheelScreen) wheelScreen.style.display = 'none';
      // remove any mode-specific body flags
      try { document.body.classList.remove('mode-time'); } catch(e) {}
    } else if (mode === 'wheel') {
      // show a simplified home-like panel for Wheel mode (no buttons / no wheel)
      homeScreen.style.display = 'none';
      container.style.display = 'none';
      if (wheelScreen) wheelScreen.style.display = 'flex';
      // stop camera if it was running
      if (typeof stopCamera === 'function') stopCamera();
      try { document.body.classList.remove('mode-time'); } catch(e) {}
    } else {
      homeScreen.style.display = 'none';
      // remove entrance animation class so it can replay next time
      try { homeScreen.classList.remove('play'); } catch(e){}
      container.style.display = 'block';
      if (wheelScreen) wheelScreen.style.display = 'none';

      // Hide all mode containers first
      modeContainers.forEach(cont => cont.style.display = 'none');
        
      // Show selected mode container
      const selectedContainer = document.getElementById(`${mode}-container`);
      if (selectedContainer) {
        selectedContainer.style.display = 'block';
      }

      // if we're entering time mode, add a body class so CSS can adjust the frame
      if (mode === 'time') try { document.body.classList.add('mode-time'); } catch(e) {}
      else try { document.body.classList.remove('mode-time'); } catch(e) {}

      // Toggle the `.home-panel` class on the main `.container` so the inner
      // white panel uses the exact same layout and blue frame as the Home screen
      // for any mode that renders inside the main `.container` (time, camera, palette).
      try {
        const panelModes = ['time','camera','palette'];
        if (panelModes.includes(mode)) {
          document.body.classList.add('panel-mode');
          container.classList.add('home-panel');
        } else {
          document.body.classList.remove('panel-mode');
          container.classList.remove('home-panel');
        }
      } catch (e) {}

      // Apply wheel-like layout to the time container itself (without toggling
      // global `mode-wheel` which changes body-level styles). This reuses the
      // `.wheel-container` layout but keeps the body/home-frame intact.
      try {
        const timeCont = document.getElementById('time-container');
        if (timeCont) {
          if (mode === 'time') timeCont.classList.add('wheel-container');
          else timeCont.classList.remove('wheel-container');
        }
      } catch (e) {}

      // previously allowed voiding the TickSelect area; removed so timer UI shows

      // Ensure the camera is stopped when leaving camera mode to avoid it running in background.
      if (mode !== 'camera' && typeof stopCamera === 'function') stopCamera();
    }

  // For palette mode we want the page background artwork (which includes the "Palette Pick"
  // title) to remain crisp. The main `.container` element normally uses `backdrop-filter: blur()`;
  // toggle a no-backdrop class so palette mode disables that blur.
  if (container) {
    if (mode === 'palette') container.classList.add('no-backdrop');
    else container.classList.remove('no-backdrop');
  }

  // Keep runtime mode state in sync so other logic can react to the active mode.
  currentMode = mode;
}

// Add event listeners for mode buttons
document.querySelectorAll('.mode-button').forEach(button => {
  // Use the button element itself (not event.target) to reliably read the data-mode
  button.addEventListener('click', () => {
    const mode = button.dataset.mode;
    if (!mode) return;
    try {
      if (mode === 'wheel') {
        const seen = localStorage.getItem('seenWheelTutorial_v1');
        if (seen === '1') { switchMode('wheel'); return; }
        const overlay = document.getElementById('wheel-tutorial-overlay');
        if (overlay) {
          // ensure controls are enabled each time the tutorial is shown
          const startBtnEl = document.getElementById('tutorial-start');
          const closeBtnEl = document.getElementById('tutorial-close');
          try { if (startBtnEl) startBtnEl.disabled = false; if (closeBtnEl) closeBtnEl.disabled = false; } catch(e){}
          overlay.hidden = false; try { drawTutorialWheel(); } catch(e){} return; }
      }
      if (mode === 'time') {
        const seen = localStorage.getItem('seenTimeTutorial_v1');
        if (seen === '1') { switchMode('time'); return; }
        const overlay = document.getElementById('time-tutorial-overlay');
        if (overlay) {
          // ensure controls are enabled each time the tutorial is shown
          const startBtnEl = document.getElementById('time-tutorial-start');
          const closeBtnEl = document.getElementById('time-tutorial-close');
          try { if (startBtnEl) startBtnEl.disabled = false; if (closeBtnEl) closeBtnEl.disabled = false; } catch(e){}
          overlay.hidden = false; try { drawTimeTutorial(); } catch(e){} return; }
      }
      if (mode === 'palette') {
        const seen = localStorage.getItem('seenPaletteTutorial_v1');
        if (seen === '1') { switchMode('palette'); return; }
        const overlay = document.getElementById('palette-tutorial-overlay');
        if (overlay) {
          const startBtnEl = document.getElementById('palette-tutorial-start');
          const closeBtnEl = document.getElementById('palette-tutorial-close');
          try { if (startBtnEl) startBtnEl.disabled = false; if (closeBtnEl) closeBtnEl.disabled = false; } catch(e){}
          overlay.hidden = false; try { drawPaletteTutorial(); } catch(e){} return; }
      }
    } catch (e) {
      // fallthrough to normal mode switch if anything fails
    }
    if (mode) switchMode(mode);
  });
});

// Draw a simple preview wheel inside the tutorial canvas
function drawTutorialWheel(){
  const c = document.getElementById('tutorial-wheel-canvas');
  if (!c) return;
  const ctx = c.getContext('2d');
  const ratio = window.devicePixelRatio || 1;
  const w = c.clientWidth || c.width;
  const h = c.clientHeight || c.height;
  c.width = Math.round(w * ratio);
  c.height = Math.round(h * ratio);
  ctx.setTransform(ratio,0,0,ratio,0,0);
  ctx.clearRect(0,0,w,h);
  const cx = w/2, cy = h/2, radius = Math.min(w,h)/2 - 8;
  const segments = 8;
  for (let i=0;i<segments;i++){
    const start = (i * 2 * Math.PI) / segments - Math.PI/2;
    const end = ((i+1) * 2 * Math.PI) / segments - Math.PI/2;
    ctx.beginPath(); ctx.moveTo(cx,cy);
    ctx.arc(cx,cy,radius,start,end);
    ctx.closePath();
    ctx.fillStyle = `hsl(${(i/segments)*360} 80% 55%)`;
    ctx.fill();
  }
  // pointer dot
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(cx, cy-radius+6, 6, 0, Math.PI*2); ctx.fill();
}

// Draw a simple TickSelect preview (ring + clock hand)
function drawTimeTutorial(){
  const c = document.getElementById('tutorial-time-canvas');
  if (!c) return;
  const ctx = c.getContext('2d');
  const ratio = window.devicePixelRatio || 1;
  const w = c.clientWidth || c.width;
  const h = c.clientHeight || c.height;
  c.width = Math.round(w * ratio);
  c.height = Math.round(h * ratio);
  ctx.setTransform(ratio,0,0,ratio,0,0);
  ctx.clearRect(0,0,w,h);
  const cx = w/2, cy = h/2, outer = Math.min(w,h)/2 - 8;
  // background ring
  ctx.beginPath(); ctx.arc(cx,cy,outer,0,Math.PI*2); ctx.lineWidth = 20; ctx.strokeStyle = 'rgba(11,87,184,0.12)'; ctx.stroke();
  // progress arc sample
  ctx.beginPath(); ctx.arc(cx,cy,outer, -Math.PI/2, Math.PI/4); ctx.lineWidth = 18; ctx.strokeStyle = 'url(#)'; ctx.strokeStyle = '#00b8ff'; ctx.stroke();
  // center dial
  ctx.beginPath(); ctx.arc(cx,cy,56,0,Math.PI*2); ctx.fillStyle = '#fff'; ctx.fill(); ctx.strokeStyle = 'rgba(0,0,0,0.06)'; ctx.lineWidth = 3; ctx.stroke();
  // hand
  ctx.beginPath(); ctx.moveTo(cx,cy); ctx.lineTo(cx + 0.7*outer, cy); ctx.strokeStyle = '#073a5a'; ctx.lineWidth = 6; ctx.stroke();
}

// Draw a simple PalettePick preview for the palette tutorial canvas
function drawPaletteTutorial(){
  const c = document.getElementById('tutorial-palette-canvas');
  if (!c) return;
  const ctx = c.getContext('2d');
  const ratio = window.devicePixelRatio || 1;
  const w = c.clientWidth || c.width;
  const h = c.clientHeight || c.height;
  c.width = Math.round(w * ratio);
  c.height = Math.round(h * ratio);
  ctx.setTransform(ratio,0,0,ratio,0,0);
  ctx.clearRect(0,0,w,h);

  // draw grid of swatches (3 columns x 2 rows)
  const cols = 3, rows = 2;
  const gap = 12;
  const sw = (w - gap*(cols+1)) / cols;
  const sh = (h - 120 - gap*(rows+1)) / rows;
  const startY = 20;
  const colors = ['#C8144A','#121C73','#F7B500','#00C853','#FF3B30','#707070'];
  for (let r=0;r<rows;r++){
    for (let col=0;col<cols;col++){
      const x = gap + col*(sw + gap);
      const y = startY + gap + r*(sh + gap);
      const idx = r*cols + col;
      ctx.beginPath();
      const cx = x + sw/2, cy = y + sh/2, radius = Math.min(sw,sh)/2;
      ctx.arc(cx, cy, radius, 0, Math.PI*2);
      ctx.closePath();
      ctx.fillStyle = colors[idx % colors.length];
      ctx.fill();
      // outline
      ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(0,0,0,0.18)'; ctx.stroke();
    }
  }

  // draw preview box below
  const pvW = w * 0.6; const pvH = 44;
  const pvX = (w - pvW)/2; const pvY = h - 64;
  ctx.fillStyle = '#000'; ctx.fillRect(pvX, pvY, pvW, pvH);
  ctx.fillStyle = '#fff'; ctx.font = '700 16px Arial'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('Selected color preview', w/2, pvY + pvH/2);
}

// Back button functionality
document.getElementById('back-button').addEventListener('click', () => {
    switchMode('home');
});

// Time-specific back button (copied behavior from wheel back button)
const timeBackBtn = document.getElementById('time-back');
if (timeBackBtn) {
  timeBackBtn.addEventListener('click', () => switchMode('home'));
}

// Wheel-screen top-left back arrow (simplified home view)
const wheelBackBtn = document.getElementById('wheel-back');
if (wheelBackBtn) {
  wheelBackBtn.addEventListener('click', () => {
    switchMode('home');
  });
}

// Introduction screen functionality
const enterBtn = document.getElementById('enter-button');
if (enterBtn) {
  enterBtn.addEventListener('click', () => {
    const introScreen = document.getElementById('intro-screen');
    const homeScreen = document.getElementById('home-screen');
    if (introScreen && homeScreen) {
      // use randomized transition
      playRandomTransition(introScreen, homeScreen);
    }
  });
}

// Initialize UI and intro behavior
window.addEventListener('DOMContentLoaded', () => {
    const introScreen = document.getElementById('intro-screen');
    const homeScreen = document.getElementById('home-screen');

    // Remove any floating mobile toggles/menu from previous experiments so we start clean
    const oldToggle = document.querySelector('.mobile-layout-toggle'); if (oldToggle) oldToggle.remove();
    const oldMenu = document.querySelector('.mobile-layout-menu'); if (oldMenu) oldMenu.remove();

    // Detect real mobile (touch + narrow). If detected, apply a clean mobile layout
    try {
      const isTouch = ('ontouchstart' in window) || (navigator.maxTouchPoints && navigator.maxTouchPoints > 0);
      const isMobileDevice = isTouch && window.innerWidth <= 820;
      if (isMobileDevice) {
        document.body.classList.add('mobile-clean');
        if (introScreen) introScreen.style.display = 'none';
        if (homeScreen) { homeScreen.style.display = 'flex'; try { homeScreen.classList.add('play'); } catch(e){} }
      } else {
        document.body.classList.remove('mobile-clean');
        if (introScreen) {
          introScreen.style.display = 'flex';
          requestAnimationFrame(() => setTimeout(() => introScreen.classList.add('play'), 60));
        }
        if (homeScreen) homeScreen.style.display = 'none';
      }
    } catch (e) {
      if (introScreen) introScreen.style.display = 'flex'; if (homeScreen) homeScreen.style.display = 'none';
    }

    // render initial state and ensure canvases are drawn for this layout
    renderNames();
    try { drawWheel(); } catch(e) {}
    try { renderNamesNotebookLarge(); } catch(e) {}
    try { drawTutorialWheel(); } catch(e) {}
    try { drawTimeTutorial(); } catch(e) {}
    try { drawPaletteTutorial(); } catch(e) {}
    // Initialize large spin-range control (drag to set spin strength)
    try {
      const track = document.querySelector('.spin-range .range-track');
      const knob = document.querySelector('.spin-range .range-knob');
      if (track && knob && spinStrength) {
        const setFromValue = (v) => {
          const min = parseFloat(spinStrength.min || 1);
          const max = parseFloat(spinStrength.max || 10);
          const t = (v - min) / (max - min);
          const pct = Math.max(0, Math.min(1, t)) * 100;
          knob.style.left = pct + '%';
          if (spinStrengthVal) spinStrengthVal.textContent = String(Math.round(v));
        };

        const updateValueFromPointer = (clientX) => {
          const rect = track.getBoundingClientRect();
          let t = (clientX - rect.left) / rect.width;
          t = Math.max(0, Math.min(1, t));
          const min = parseFloat(spinStrength.min || 1);
          const max = parseFloat(spinStrength.max || 10);
          const val = Math.round(min + t * (max - min));
          spinStrength.value = val;
          if (spinStrengthVal) spinStrengthVal.textContent = String(val);
          knob.style.left = (t*100) + '%';
        };

        // initialize
        setFromValue(parseFloat(spinStrength.value || spinStrength.defaultValue || 6));

        let dragging = false;
        knob.addEventListener('pointerdown', (e) => {
          dragging = true; knob.setPointerCapture(e.pointerId);
        });
        document.addEventListener('pointermove', (e) => {
          if (!dragging) return;
          updateValueFromPointer(e.clientX);
        });
        document.addEventListener('pointerup', (e) => { if (dragging) { dragging = false; } });

        // click on track
        track.addEventListener('click', (e) => { updateValueFromPointer(e.clientX); });

        // sync when the small spinStrength input changes elsewhere
        spinStrength.addEventListener('input', (e) => { setFromValue(parseFloat(spinStrength.value)); });
      }
    } catch (err) { console.warn('spin-range init failed', err); }
});

// Randomized transition helper
function playRandomTransition(fromEl, toEl) {
  if (!toEl) return;
  const variants = ['slideUp','slideLeft','fadeScale','flip','zoom'];
  const choice = variants[Math.floor(Math.random() * variants.length)];
  const outClass = 'transition-out-' + choice;
  const inClass = 'transition-in-' + choice;

  try {
    // prepare toEl
    toEl.style.display = toEl === document.getElementById('home-screen') ? 'flex' : 'block';
    toEl.classList.remove('play');
    toEl.classList.add(inClass);
    // ensure toEl is rendered before starting
    void toEl.offsetWidth;
    if (fromEl) {
      fromEl.classList.add(outClass);
    }

    let ended = 0; const totalToWait = (fromEl ? 2 : 1);
    function doneOne() {
      ended++;
      if (ended >= totalToWait) {
        // cleanup
        toEl.classList.remove(inClass);
        if (fromEl) {
          fromEl.classList.remove(outClass);
          try { fromEl.style.display = 'none'; } catch(e) {}
        }
        // ensure home play class triggers inner animations
        try { toEl.classList.add('play'); } catch(e) {}
      }
    }

    // listen for animationend on both
    toEl.addEventListener('animationend', function onEnd() { toEl.removeEventListener('animationend', onEnd); doneOne(); });
    if (fromEl) {
      fromEl.addEventListener('animationend', function onEnd2(){ fromEl.removeEventListener('animationend', onEnd2); doneOne(); });
    }

    // safety: timeout in case animationend doesn't fire
    setTimeout(()=>{ if (ended < totalToWait) { ended = totalToWait; toEl.classList.remove(inClass); if (fromEl) fromEl.classList.remove(outClass); try { fromEl.style.display='none'; } catch(e){} try{ toEl.classList.add('play'); } catch(e){} } }, 1200);
  } catch (err) { console.warn('transition failed', err); if (fromEl) try{ fromEl.style.display='none'; } catch(e){} toEl.style.display = 'flex'; try{ toEl.classList.add('play'); } catch(e){} }
}

// Redraw canvases on resize so canvas backing stores match CSS size (debounced)
(function(){
  let resizeTimeout = null;
  function handleResize(){
    try {
      // redraw main wheel and tutorial canvases to match new CSS sizes
      if (typeof drawWheel === 'function') drawWheel();
      if (typeof drawTutorialWheel === 'function') drawTutorialWheel();
      if (typeof drawTimeTutorial === 'function') drawTimeTutorial();
    } catch (e) { console.warn('resize redraw failed', e); }
  }
  window.addEventListener('resize', () => {
    if (resizeTimeout) clearTimeout(resizeTimeout);
    resizeTimeout = setTimeout(handleResize, 140);
  });
  // also trigger once on orientation change for mobiles
  window.addEventListener('orientationchange', () => {
    if (resizeTimeout) clearTimeout(resizeTimeout);
    resizeTimeout = setTimeout(handleResize, 200);
  });
})();

// Mobile UI setup: add toggles and compact behavior for small screens
(function(){
  function setupMobileUI() {
    // Treat touch devices with narrow viewports as mobile/tablet for the simplified mobile UI
    const isTouch = ('ontouchstart' in window) || (navigator.maxTouchPoints && navigator.maxTouchPoints > 0);
    const isMobile = isTouch && window.innerWidth <= 820;
    if (isMobile) document.body.classList.add('is-mobile'); else document.body.classList.remove('is-mobile');

    // Apply chosen mobile variant (polished vs compact)
    try { const pref = localStorage.getItem('mobileLayout_v1') || 'polished'; applyMobileVariant(pref); } catch(e) {}

    // For each wheel container, insert names toggle if missing
    document.querySelectorAll('.wheel-container').forEach(wc => {
      const names = wc.querySelector('.names-control');
      const controls = wc.querySelector('.wheel-controls');
      // add names toggle button if not present
      if (names && !wc.querySelector('.names-toggle')) {
        const btn = document.createElement('button'); btn.className = 'names-toggle'; btn.type='button'; btn.innerHTML = '<span>Names</span><span class="caret">▾</span>';
        names.classList.add('collapsed');
        btn.addEventListener('click', () => {
          const open = names.classList.toggle('open'); names.classList.toggle('collapsed', !open);
          btn.classList.toggle('open', open);
          btn.querySelector('.caret').textContent = open ? '▴' : '▾';
        });
        wc.insertBefore(btn, names);
      }

      // add controls toggle button if not present
      if (controls && !wc.querySelector('.controls-toggle')) {
        const cb = document.createElement('button'); cb.className = 'controls-toggle'; cb.type='button'; cb.innerHTML = '<span>Controls</span><span class="caret">▾</span>';
        controls.classList.add('collapsed');
        cb.addEventListener('click', () => {
          const open = controls.classList.toggle('open'); controls.classList.toggle('collapsed', !open);
          cb.classList.toggle('open', open);
          cb.querySelector('.caret').textContent = open ? '▴' : '▾';
        });
        // place after wheel-wrap if present, else at end
        const wrap = wc.querySelector('.wheel-wrap');
        if (wrap && wrap.nextSibling) wc.insertBefore(cb, wrap.nextSibling);
        else wc.appendChild(cb);
      }
    });
  }

  // Initialize on DOM ready and when crossing breakpoints
  window.addEventListener('DOMContentLoaded', setupMobileUI);
  let lastMobile = window.innerWidth <= 820;
  window.addEventListener('resize', () => {
    const nowMobile = window.innerWidth <= 820;
    if (nowMobile !== lastMobile) { lastMobile = nowMobile; setupMobileUI(); }
  });
  window.addEventListener('orientationchange', () => setTimeout(setupMobileUI, 220));
})();

// Mobile layout variant handling UI + persistence
function applyMobileVariant(name){
  try{
    document.body.classList.remove('is-mobile-polished','is-mobile-compact');
    if (!document.body.classList.contains('is-mobile')) return;
    if (name === 'compact') document.body.classList.add('is-mobile-compact');
    else document.body.classList.add('is-mobile-polished');
  }catch(e){}
}

function createMobileLayoutToggle(){
  if (!('ontouchstart' in window)) return; // only show on touch devices
  // avoid duplicate
  if (document.querySelector('.mobile-layout-toggle')) return;
  const btn = document.createElement('button'); btn.className = 'mobile-layout-toggle'; btn.setAttribute('aria-label','Mobile layout settings');
  btn.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M12 2v2" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M12 20v2" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M4.9 4.9l1.4 1.4" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M17.7 17.7l1.4 1.4" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M2 12h2" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M20 12h2" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  document.body.appendChild(btn);

  const menu = document.createElement('div'); menu.className = 'mobile-layout-menu'; menu.hidden = true;
  const polishedBtn = document.createElement('button'); polishedBtn.textContent = 'Polished (default)';
  const compactBtn = document.createElement('button'); compactBtn.textContent = 'Compact (minimal)';
  menu.appendChild(polishedBtn); menu.appendChild(compactBtn);
  document.body.appendChild(menu);

  function refreshMenu(){
    const cur = localStorage.getItem('mobileLayout_v1') || 'polished';
    polishedBtn.classList.toggle('selected', cur === 'polished');
    compactBtn.classList.toggle('selected', cur === 'compact');
  }
  refreshMenu();

  btn.addEventListener('click', (e)=>{ menu.hidden = !menu.hidden; });
  polishedBtn.addEventListener('click', ()=>{ localStorage.setItem('mobileLayout_v1','polished'); applyMobileVariant('polished'); refreshMenu(); menu.hidden=true; });
  compactBtn.addEventListener('click', ()=>{ localStorage.setItem('mobileLayout_v1','compact'); applyMobileVariant('compact'); refreshMenu(); menu.hidden=true; });

  // close when clicking outside
  document.addEventListener('click', (e)=>{ if (!menu.contains(e.target) && !btn.contains(e.target)) menu.hidden = true; });
}

// Previously this created a floating mobile layout toggle. We've removed that
// so do not auto-create the toggle to keep the UI clean.
// (createMobileLayoutToggle is intentionally not invoked)

// Ensure input fields are scrolled into view on mobile when focused
(function(){
  window.addEventListener('focusin', (e) => {
    try {
      if (!document.body.classList.contains('is-mobile') && !document.body.classList.contains('mobile-clean')) return;
      const t = e.target;
      if (!t) return;
      const tag = (t.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select') {
        // small delay to allow virtual keyboard to appear on mobile
        setTimeout(() => {
          try { t.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (err) { t.scrollIntoView(); }
        }, 320);
      }
    } catch (err) { /* ignore */ }
  });
})();

// --- Time pick behavior ---
// Time Pick controller: handles ring animation, start/pause/reset and multi-winner selection
(() => {
  if (!timeRingProgress || !timeRingText || !timeStartBtn) return;

  const RADIUS = 170;
  const CIRC = 2 * Math.PI * RADIUS; // matches SVG dasharray (updated for larger ring)
  let totalMs = 0;
  let endTime = 0;
  let running = false;
  let paused = false;
  let pauseRemaining = 0;
  let rafId = 0;
  let lastSecond = null;

  function updateRing(remainingMs) {
    const pct = Math.max(0, Math.min(1, remainingMs / totalMs));
    const dash = CIRC * pct;
    timeRingProgress.style.strokeDashoffset = String(dash);
    // show ceil seconds (minimum 1 until finished)
    const sec = Math.max(0, Math.ceil(remainingMs / 1000));
    timeRingText.textContent = String(sec);
    // animate clock hands: rotate around origin (0,0) inside the translated group
    try {
      if (timeHandSec && totalMs > 0) {
        const elapsed = Math.max(0, totalMs - remainingMs);
        const frac = Math.max(0, Math.min(1, elapsed / totalMs));
        const secAngle = frac * 360; // full sweep for the second/fast hand
        const minAngle = frac * 360 * 0.25; // slower-moving minute/anchor hand
        timeHandSec.setAttribute('transform', `rotate(${secAngle})`);
        if (timeHandMin) timeHandMin.setAttribute('transform', `rotate(${minAngle})`);
      }
    } catch (e) { /* ignore SVG transform errors on older browsers */ }
    return sec;
  }

  function stopRunner() {
    running = false;
    paused = false;
    if (rafId) cancelAnimationFrame(rafId);
    rafId = 0;
    timeStartBtn.disabled = false;
  }

  function pickWinnersAndShow(namesToUse) {
    const want = Math.max(1, Math.min(parseInt(timeWinnerCountInput.value) || 1, namesToUse.length));
    const winners = [];
    const pool = namesToUse.slice();
    for (let i = 0; i < want && pool.length > 0; i++) {
      const r = Math.floor(Math.random() * pool.length);
      winners.push(pool.splice(r, 1)[0]);
    }
    // Reveal each winner by removing them from the notebook with an animation,
    // then animate them into the winner slot.
    winners.forEach((w, i) => {
      setTimeout(() => {
        animateRemoveThenSlot(w);
      }, i * 900);
    });
  }

  function runner(now) {
    if (!running) return;
    const remainingMs = Math.max(0, endTime - now);
    const sec = updateRing(remainingMs);
    // beep on each second boundary if enabled
    if (sec !== lastSecond) {
      lastSecond = sec;
      if (timeSoundCheckbox && timeSoundCheckbox.checked) playTick();
    }
    if (remainingMs <= 0) {
      stopRunner();
      // pick winners (use all available names)
      const namesToUse = timePickNames.slice();
      if (namesToUse.length === 0) return alert('No names available to pick.');
      pickWinnersAndShow(namesToUse);
      return;
    }
    rafId = requestAnimationFrame(runner);
  }

  // Start handler
  timeStartBtn.addEventListener('click', () => {
    if (running) return; // already running
    if (timePickNames.length === 0) return alert('Add names to Time Pick first.');
    const seconds = Math.max(1, Math.min(99, parseInt(timeShakeInput.value) || 3));
    totalMs = seconds * 1000;
    endTime = performance.now() + totalMs;
    running = true; paused = false; lastSecond = null;
    timeStartBtn.disabled = true;
    try {
      if (timeHandSec) timeHandSec.setAttribute('transform', 'rotate(0)');
      if (timeHandMin) timeHandMin.setAttribute('transform', 'rotate(0)');
    } catch (e) {}
    rafId = requestAnimationFrame(runner);
  });

  // Pause/resume
  if (timePauseBtn) timePauseBtn.addEventListener('click', () => {
    if (!running) return;
    if (!paused) {
      // pause
      paused = true;
      pauseRemaining = Math.max(0, endTime - performance.now());
      if (rafId) cancelAnimationFrame(rafId);
      rafId = 0;
      timePauseBtn.textContent = 'Resume';
    } else {
      // resume
      paused = false;
      endTime = performance.now() + pauseRemaining;
      timePauseBtn.textContent = 'Pause';
      rafId = requestAnimationFrame(runner);
    }
  });

  // Reset
  if (timeResetBtn) timeResetBtn.addEventListener('click', () => {
    stopRunner();
    // reset ring visuals
    timeRingProgress.style.strokeDashoffset = String(CIRC);
    timeRingText.textContent = '';
    try {
      if (timeHandSec) timeHandSec.setAttribute('transform', 'rotate(0)');
      if (timeHandMin) timeHandMin.setAttribute('transform', 'rotate(0)');
    } catch (e) {}
  });

  // Import names
  if (timeImportBtn && timeImportTextarea) timeImportBtn.addEventListener('click', () => {
    const lines = (timeImportTextarea.value || '').split(/\r?\n/).map(s => s.trim()).filter(Boolean);
    if (lines.length === 0) return alert('Paste some names into the import box first.');
    lines.forEach(l => { if (!timePickNames.includes(l)) timePickNames.push(l); });
    renderTimePickNames();
    timeImportTextarea.value = '';
  });

  // Save list to file
  if (timeSaveListBtn) timeSaveListBtn.addEventListener('click', () => {
    const blob = new Blob([timePickNames.join('\n')], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = 'time-pick-list.txt'; document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
  });

  // Randomize names
  if (timeRandomizeNamesBtn) timeRandomizeNamesBtn.addEventListener('click', () => {
    for (let i = timePickNames.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [timePickNames[i], timePickNames[j]] = [timePickNames[j], timePickNames[i]];
    }
    renderTimePickNames();
  });

  // Clear names
  if (timeClearNamesBtn) timeClearNamesBtn.addEventListener('click', () => {
    if (!confirm('Clear all Time Pick names?')) return;
    timePickNames = [];
    renderTimePickNames();
  });

})();

/* Palette swatch editor: black-outline already added via CSS. Wire swatch clicks to open
   an in-page color-picker overlay so users can change any swatch color. */
(function(){
  let swatches = Array.from(document.querySelectorAll('.palette-swatch'));
  const previewInner = document.querySelector('.palette-preview-inner');
  const previewHexEl = document.querySelector('.palette-hex');

  if (!swatches || swatches.length === 0) return;

  function toHex(rgb){
    if (!rgb) return '';
    rgb = rgb.trim();
    if (rgb[0] === '#') return rgb.toUpperCase();
    const m = rgb.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/i);
    if (!m) return rgb;
    const r = parseInt(m[1],10), g = parseInt(m[2],10), b = parseInt(m[3],10);
    return '#' + [r,g,b].map(v => v.toString(16).padStart(2,'0')).join('').toUpperCase();
  }

  function updatePreviewColor(color){
    if (previewInner) {
      try { previewInner.style.setProperty('background', color, 'important'); } catch(e) { previewInner.style.background = color; }
    }
    if (previewHexEl) previewHexEl.textContent = toHex(color);
  }

  // Build picker palette of colors
  const pickerColors = [
    '#FF5252','#FF1744','#FF6E40','#FFC107','#FFEA00','#76FF03','#00FF00','#00BCD4','#2196F3','#1E90FF','#7B1FA2','#9C27B0',
    '#E91E63','#FF00FF','#00FFE0','#FFFFFF','#000000','#707070','#8B4513','#FFD700','#00CED1','#4B0082','#ADFF2F','#FF69B4'
  ];

  function openColorPicker(target){
    if (!target) return;
    // create overlay
    let ov = document.getElementById('color-picker-overlay');
    if (ov) ov.remove();
    ov = document.createElement('div'); ov.id = 'color-picker-overlay';
    const panel = document.createElement('div'); panel.className = 'color-picker-panel';
    panel.innerHTML = `
      <div class="color-picker-top">
        <div class="color-picker-title">Pick a color</div>
        <button class="bb-close" aria-label="Close">✕</button>
      </div>
      <div class="color-picker-grid" role="list"></div>
      <div class="color-picker-actions">
        <button class="secondary" id="cp-cancel">Cancel</button>
        <button class="primary" id="cp-random">Random</button>
      </div>`;
    ov.appendChild(panel);
    document.body.appendChild(ov);
    document.body.classList.add('home-open');

    const grid = panel.querySelector('.color-picker-grid');
    pickerColors.forEach(c => {
      const b = document.createElement('button');
      b.className = 'color-option';
      b.style.background = c;
      b.setAttribute('data-color', c);
      b.addEventListener('click', () => {
        applyColorToSwatch(target, c);
        closePicker();
      });
      grid.appendChild(b);
    });

    panel.querySelector('.bb-close').addEventListener('click', closePicker);
    panel.querySelector('#cp-cancel').addEventListener('click', closePicker);
    panel.querySelector('#cp-random').addEventListener('click', ()=>{
      const c = pickerColors[Math.floor(Math.random() * pickerColors.length)];
      applyColorToSwatch(target, c);
      closePicker();
    });

    function closePicker(){ try{ ov.remove(); document.body.classList.remove('home-open'); } catch(e){} }
  }

  function applyColorToSwatch(swatch, color){
    if (!swatch) return;
    // set inline background and data-color
    swatch.style.background = color;
    // set the element color so CSS `currentColor` can be used for neon glows
    try { swatch.style.color = color; } catch(e) {}
    swatch.setAttribute('data-color', color);
    // update preview if this swatch is selected
    swatches.forEach(s => s.classList.remove('selected'));
    swatch.classList.add('selected');
    // preview remains black until a final pick is made (per UX). Final color is applied when selection ends.
  }

  // Randomize / Confirm buttons (randomize colors, then start selection)
  const btnRandom = document.getElementById('palette-randomize');
  const btnConfirm = document.getElementById('palette-confirm');
  let selectionRunning = false;
  // store original colors so the left button can revert to them
  let paletteOriginalColors = null;

  function shuffleArray(a){
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
  }

  function randomizeSwatches(){
    // legacy: simple randomize (kept for direct calls)
    const colors = swatches.map(s => s.getAttribute('data-color') || window.getComputedStyle(s).backgroundColor);
    shuffleArray(colors);
    swatches.forEach((s, i) => {
      const c = colors[i] || '#777777';
      s.style.background = c;
      try { s.style.color = c; } catch(e) {}
      s.setAttribute('data-color', c);
      s.classList.remove('neon','shining');
    });
    // preview stays black until final selection
  }

  function randomizeOrToggleReset(){
    if (!paletteOriginalColors) {
      // save original colors then randomize
      paletteOriginalColors = swatches.map(s => s.getAttribute('data-color') || window.getComputedStyle(s).backgroundColor);
      randomizeSwatches();
      try { btnRandom.classList.add('toggled'); btnRandom.setAttribute('aria-pressed','true'); } catch(e) {}
    } else {
      // revert to saved originals
      swatches.forEach((s, i) => {
        const c = paletteOriginalColors[i] || '#777777';
        s.style.background = c;
        try { s.style.color = c; } catch(e) {}
        s.setAttribute('data-color', c);
        s.classList.remove('neon','shining');
      });
      paletteOriginalColors = null;
      try { btnRandom.classList.remove('toggled'); btnRandom.removeAttribute('aria-pressed'); } catch(e) {}
    }
  }

  function easeOutCubic(x){ return 1 - Math.pow(1 - x, 3); }

  function startSelection(){
    if (selectionRunning) return;
    selectionRunning = true;
    // clear existing neon states
    swatches.forEach(s => { s.classList.remove('neon'); s.classList.remove('shining'); });

    // enable dark-mode so the site dims and the swatches glow brightly
    try { document.body.classList.add('palette-dark-mode'); } catch (e) {}

    const n = swatches.length;
    // run several full rotations so the light scrolls across each swatch many times
    const rotations = 3 + Math.floor(Math.random() * 4); // 3..6 rotations
    const cycles = rotations * n + Math.floor(Math.random() * n); // total steps
    // a slower full-duration to make the scrolling feel deliberate
    const totalDuration = 5000 + Math.floor(Math.random() * 4000); // 5000..9000ms
    const startIndex = Math.floor(Math.random() * n);
    let prevIndex = -1;

    // schedule each step using eased timing so the highlight scrolls and decelerates
    for (let i = 0; i < cycles; i++){
      const tNorm = cycles === 1 ? 1 : i / (cycles - 1);
      const t = Math.round(totalDuration * easeOutCubic(tNorm));
      setTimeout(((step)=>{
        return ()=>{
          const idx = (startIndex + step) % n;
          // remove shining from previous (allow a tiny overlap for smoother flow)
          if (prevIndex >= 0 && swatches[prevIndex]) swatches[prevIndex].classList.remove('shining');
          // add shining to current
          const cur = swatches[idx];
          if (cur) cur.classList.add('shining');
          prevIndex = idx;
          // if final step, finalize: convert to neon and update preview
          if (step === cycles - 1){
            // short pause so the final glow reads clearly
            setTimeout(()=>{
              swatches.forEach(s => s.classList.remove('shining'));
              const final = swatches[idx];
              if (final) {
                final.classList.add('neon');
                swatches.forEach(s => s.classList.remove('selected'));
                final.classList.add('selected');
                const c = final.getAttribute('data-color') || window.getComputedStyle(final).backgroundColor;
                updatePreviewColor(c);
              }
              selectionRunning = false;
              // after a short hold, fade out the dark overlay so the site returns to normal
              try {
                const FADE_HOLD = 700; // ms before starting fade so user sees the final neon
                const FADE_DUR = 900; // must match CSS transition
                setTimeout(() => {
                  document.body.classList.add('palette-dark-mode-fade');
                  // after fade finishes, remove both classes
                  setTimeout(() => {
                    document.body.classList.remove('palette-dark-mode');
                    document.body.classList.remove('palette-dark-mode-fade');
                  }, FADE_DUR + 40);
                }, FADE_HOLD);
              } catch (e) {}
            }, 260);
          }
        };
      })(i), t);
    }
  }

  if (btnRandom) btnRandom.addEventListener('click', (e) => { e.preventDefault(); randomizeOrToggleReset(); });
  if (btnConfirm) btnConfirm.addEventListener('click', (e) => { e.preventDefault(); startSelection(); });

  // Remove button: remove the last swatch (keep at least one)
  const btnRemove = document.getElementById('palette-remove');
  if (btnRemove) btnRemove.addEventListener('click', (e) => {
    e.preventDefault();
    if (selectionRunning) return; // don't allow removing while selection runs
    const container = document.querySelector('.palette-swatches');
    if (!container) return;
    const current = Array.from(container.querySelectorAll('.palette-swatch'));
    if (current.length <= 1) {
      alert('Cannot remove the last color.');
      return;
    }
    // prefer the selected swatch; fallback to last
    const selected = container.querySelector('.palette-swatch.selected');
    const toRemove = selected || current[current.length - 1];
    const wasSelected = toRemove.classList && toRemove.classList.contains && toRemove.classList.contains('selected');
    try { toRemove.remove(); } catch (e) { container.removeChild(toRemove); }
    // refresh swatches reference
    swatches = Array.from(document.querySelectorAll('.palette-swatch'));
    // ensure each remaining swatch has inline color set for glows
    swatches.forEach(s => {
      const dc = s.getAttribute('data-color');
      if (dc) { s.style.background = dc; try { s.style.color = dc; } catch(e) {} }
    });
    // choose a new selected swatch (prefer next index if available)
    if (swatches.length > 0) {
      swatches.forEach(s => s.classList.remove('selected','neon','shining'));
      // if we removed a selected swatch, try to select element at same index, else pick first
      let pick = 0;
      if (wasSelected) {
        // attempt to find element at removed index position
        const idx = Math.min(current.indexOf(toRemove), swatches.length - 1);
        pick = idx >= 0 ? idx : 0;
      }
      const pickEl = swatches[pick] || swatches[0];
      if (pickEl) {
        pickEl.classList.add('selected');
        const computed = window.getComputedStyle(pickEl).backgroundColor;
        updatePreviewColor(computed);
      }
    }
    // clear saved original colors if they no longer match current length
    if (paletteOriginalColors && paletteOriginalColors.length > swatches.length) paletteOriginalColors = null;
  });

  // initialize preview from first swatch
  (function init(){
    const first = swatches[0];
    // ensure each swatch has its `color` set so CSS `currentColor` glows correctly
    swatches.forEach(s => {
      s.classList.remove('selected');
      const dc = s.getAttribute('data-color');
      if (dc) {
        s.style.background = dc;
        try { s.style.color = dc; } catch(e) {}
      } else {
        const comp = window.getComputedStyle(s).backgroundColor;
        try { s.style.color = comp; } catch(e) {}
      }
    });
    // apply initial selected state to first and update preview
    if (first) { first.classList.add('selected'); const computed = window.getComputedStyle(first).backgroundColor; updatePreviewColor(computed); }
  })();

  // wire click/dblclick events: single-click selects, double-click opens color picker
  swatches.forEach(s => {
    s.addEventListener('click', (e) => {
      e.preventDefault();
      swatches.forEach(x => x.classList.remove('selected'));
      s.classList.add('selected');
    });
    s.addEventListener('dblclick', (e) => {
      e.preventDefault();
      openColorPicker(s);
    });
    // if swatch has data-color attribute, ensure visual matches and set `color` for glows
    const dc = s.getAttribute('data-color');
    if (dc) {
      s.style.background = dc;
      try { s.style.color = dc; } catch(e) {}
    } else {
      const comp = window.getComputedStyle(s).backgroundColor;
      try { s.style.color = comp; } catch(e) {}
    }
  });

  // Add button: append a new swatch
  const btnAdd = document.getElementById('palette-add');
  if (btnAdd) btnAdd.addEventListener('click', (e) => {
    e.preventDefault();
    if (selectionRunning) return;
    const container = document.querySelector('.palette-swatches');
    if (!container) return;
    // create new swatch with a generated color (based on current count)
    const defaultColor = generateColors(6 + swatches.length).slice(-1)[0] || '#777777';
    const btn = document.createElement('button');
    btn.className = 'palette-swatch';
    btn.setAttribute('data-color', defaultColor);
    btn.setAttribute('aria-label', `Color ${swatches.length + 1}`);
    btn.style.background = defaultColor;
    try { btn.style.color = defaultColor; } catch(e) {}
    // wire events same as others
    btn.addEventListener('click', (ev) => { ev.preventDefault(); swatches.forEach(x => x.classList.remove('selected')); btn.classList.add('selected'); });
    btn.addEventListener('dblclick', (ev) => { ev.preventDefault(); openColorPicker(btn); });
    container.appendChild(btn);
    // refresh swatches reference
    swatches = Array.from(document.querySelectorAll('.palette-swatch'));
    // select the new swatch and update preview
    swatches.forEach(x => x.classList.remove('selected','neon','shining'));
    btn.classList.add('selected');
    updatePreviewColor(defaultColor);
  });

})();

// CHEAT: Alferez Image — type "alferez" anywhere (not while typing in inputs) to view the image
(function(){
  const CHEAT = 'alferez';
  let buf = '';

  document.addEventListener('keydown', (e) => {
    const el = document.activeElement;
    if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)) return;
    const key = (e.key || '').toLowerCase();
    if (!key || key.length !== 1) return;
    buf += key;
    if (buf.length > CHEAT.length) buf = buf.slice(-CHEAT.length);
    if (buf === CHEAT) {
      buf = '';
      openAlferezImage();
    }
  });

  function openAlferezImage(){
    if (document.getElementById('alferez-overlay')) {
      const ov = document.getElementById('alferez-overlay');
      ov.style.display = 'flex';
      return;
    }

    const ov = document.createElement('div');
    ov.id = 'alferez-overlay';
    ov.innerHTML = `
      <div class="alferez-panel">
        <button id="alferez-close" class="bb-close" aria-label="Close">✕</button>
        <div class="alferez-content">
          <h2 class="alferez-title">Alferez</h2>
          <div class="alferez-image-container">
            <img src="alferez.png" alt="Alferez" class="alferez-image" onerror="this.style.display='none'; this.nextElementSibling.style.display='block';" />
            <div class="alferez-error" style="display: none;">Image not found: alferez.png</div>
          </div>
        </div>
      </div>`;

    document.body.appendChild(ov);
    document.body.classList.add('home-open');

    // Add event listener for close button
    document.getElementById('alferez-close').addEventListener('click', () => {
      ov.remove();
      document.body.classList.remove('home-open');
    });
  }

})();

// CHEAT: Destroy — type "destroy" on the Home/Intro screen to break the main card as an easter-egg
(function(){
  const CHEAT = 'destroy';
  let buf = '';

  document.addEventListener('keydown', (e) => {
    const el = document.activeElement;
    if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)) return;
    const key = (e.key || '').toLowerCase();
    if (!key || key.length !== 1) return;
    buf += key;
    if (buf.length > CHEAT.length) buf = buf.slice(-CHEAT.length);
    if (buf === CHEAT) {
      buf = '';
      try {
        const intro = document.getElementById('intro-screen');
        const home = document.getElementById('home-screen');
        const introVisible = intro && window.getComputedStyle(intro).display !== 'none';
        const homeVisible = home && window.getComputedStyle(home).display !== 'none';
        if (introVisible) { triggerDestroy(document.querySelector('.intro-card')); }
        else if (homeVisible) { triggerDestroy(document.querySelector('.home-panel')); }
      } catch (err) { console.warn('destroy cheat failed', err); }
    }
  });

  function triggerDestroy(target) {
    if (!target || target.dataset.__destroyed) return;
    target.dataset.__destroyed = '1';

    // If this is the home panel, use the full-screen glitch destroy effect
    const opts = Array.from(target.querySelectorAll('.home-options .mode-button'));
    if (opts && opts.length > 0) {
      triggerGlitchDestroy(target);
      return;
    }

    // fallback: simple tumble + shards for other targets
    finishPanelDestroy(target);
  }

  // Full-screen glitch destroy: choose one of 10 visual variants, slower by default
  function triggerGlitchDestroy(target) {
    if (!target) return;
    const variant = Math.floor(Math.random() * 10) + 1; // 1..10
    const body = document.body;
    body.classList.add('glitch-screen');
    let variantClass = '';

    // default params (slower/taller durations than before)
    let flingMult = 1.6;
    let durMin = 800;
    let durExtra = 1200;
    let stagger = 140;
    let flickerInterval = 110;
    let overlayOpacity = 1;
    let finalDelay = 3000 + Math.round(Math.random() * 1200);

    switch (variant) {
      case 1: // Classic, slightly slower
        variantClass = 'glitch-classic';
        flingMult = 1.4; durMin = 900; durExtra = 1000; stagger = 140; flickerInterval = 100; finalDelay = 3200; break;
      case 2: // Slow heavy (big slow pieces)
        variantClass = 'glitch-slow-heavy';
        flingMult = 1.0; durMin = 1200; durExtra = 1400; stagger = 180; flickerInterval = 180; finalDelay = 4200; break;
      case 3: // RGB split look
        variantClass = 'glitch-rgb';
        flingMult = 1.6; durMin = 800; durExtra = 1100; stagger = 120; flickerInterval = 90; finalDelay = 3600; break;
      case 4: // Invert strobe
        variantClass = 'glitch-invert';
        flingMult = 1.8; durMin = 700; durExtra = 1000; stagger = 90; flickerInterval = 60; finalDelay = 3000; break;
      case 5: // Pixelated / chunky
        variantClass = 'glitch-pixel';
        flingMult = 1.1; durMin = 1100; durExtra = 1300; stagger = 160; flickerInterval = 140; finalDelay = 3800; break;
      case 6: // Zoom and drift
        variantClass = 'glitch-zoom';
        flingMult = 0.95; durMin = 1000; durExtra = 1400; stagger = 160; flickerInterval = 120; finalDelay = 4000; break;
      case 7: // Scanline sweep
        variantClass = 'glitch-lines';
        flingMult = 1.4; durMin = 800; durExtra = 900; stagger = 130; flickerInterval = 95; finalDelay = 3400; break;
      case 8: // Slow float (gentle drift)
        variantClass = 'glitch-slow';
        flingMult = 0.6; durMin = 1400; durExtra = 1600; stagger = 200; flickerInterval = 220; finalDelay = 4800; break;
      case 9: // Chaotic extreme
        variantClass = 'glitch-chaos';
        flingMult = 2.6; durMin = 600; durExtra = 1600; stagger = 80; flickerInterval = 70; finalDelay = 3000; break;
      case 10: // Echo duplicates
        variantClass = 'glitch-echo';
        flingMult = 1.8; durMin = 900; durExtra = 1400; stagger = 120; flickerInterval = 110; finalDelay = 3800; break;
    }

    if (variantClass) body.classList.add(variantClass);

    const overlay = document.createElement('div'); overlay.className = 'glitch-overlay'; document.body.appendChild(overlay);
    overlay.style.opacity = '0';
    requestAnimationFrame(()=> overlay.style.opacity = String(overlayOpacity));

    // collect interactive elements and create clones
    const toFling = Array.from(target.querySelectorAll('button, a, input'));
    const clones = [];
    toFling.forEach((el, i) => {
      const r = el.getBoundingClientRect();
      const c = el.cloneNode(true);
      c.classList.add('destroy-clone');
      c.style.left = r.left + 'px'; c.style.top = r.top + 'px'; c.style.width = r.width + 'px'; c.style.height = r.height + 'px';
      c.style.display = 'flex'; c.style.alignItems = 'center'; c.style.justifyContent = 'center';
      c.style.position = 'fixed'; c.style.zIndex = 12300 + i;
      const tMs = durMin + Math.round(Math.random() * durExtra);
      c.style.transition = `transform ${tMs}ms cubic-bezier(.22,.9,.33,1), opacity ${Math.max(400, Math.round(tMs*0.6))}ms ease`;
      document.body.appendChild(c);
      clones.push(c);
      try { el.style.visibility = 'hidden'; } catch(e){}
      // if variant is echo, create a faint duplicate behind
      if (variant === 10) {
        const e2 = c.cloneNode(true); e2.style.opacity = '0.7'; e2.style.zIndex = 12290 + i; e2.style.transitionDelay = '40ms'; document.body.appendChild(e2); clones.push(e2);
      }
    });

    // fling clones using variant multipliers and stagger
    clones.forEach((c, i) => {
      setTimeout(()=>{
        const dx = (Math.random()-0.5) * (window.innerWidth * flingMult);
        const dy = (Math.random()-0.5) * (window.innerHeight * flingMult);
        const rot = (Math.random()-0.5) * 1440 * (flingMult/1.2);
        const scl = 0.5 + Math.random() * (1.8 * (1 + (flingMult/3)));
        c.style.transform = `translate(${Math.round(dx)}px, ${Math.round(dy)}px) rotate(${Math.round(rot)}deg) scale(${scl})`;
        c.style.opacity = '0';
      }, stagger * i + Math.round(Math.random()*120));
    });

    // flicker effect (adjusted speed)
    const flicker = setInterval(()=>{ body.style.filter = `grayscale(100%) contrast(${110 + Math.round(Math.random()*90)}%)`; }, flickerInterval);

    // final fade-to-black after variant-specific delay
    setTimeout(()=>{
      clearInterval(flicker);
      const fade = document.createElement('div'); fade.className = 'glitch-fade-to-black'; document.body.appendChild(fade);
      requestAnimationFrame(()=> fade.style.opacity = '1');
      // remove clones
      clones.forEach(c=>{ try{ c.remove(); } catch(e){} });
      overlay.style.opacity = '0';
      try { target.style.display = 'none'; } catch(e){}
      // cleanup variant classes
      setTimeout(()=>{
        try { fade.remove(); overlay.remove(); } catch(e){}
        body.classList.remove('glitch-screen');
        if (variantClass) body.classList.remove(variantClass);
        body.style.filter = '';
      }, 1000);
    }, finalDelay);
  }

  function finishPanelDestroy(target){
    // add slight 3D tumble class
    target.classList.add('panel-destroying');
    // create scratch overlay
    const scratch = document.createElement('div'); scratch.className = 'panel-scratch';
    target.appendChild(scratch);

    // after a short delay, apply tumble transform
    requestAnimationFrame(() => {
      target.style.transition = 'transform 900ms cubic-bezier(.22,.9,.33,1), opacity 520ms ease';
      target.style.transform = 'rotate(-24deg) translateY(24px)';
      target.style.opacity = '0.14';
      scratch.style.opacity = '1';
    });

    // spawn shards that fly outward
    const rect = target.getBoundingClientRect();
    const shards = [];
    const shardCount = 12;
    const bg = window.getComputedStyle(target).backgroundColor || '#fff';
    for (let i=0;i<shardCount;i++){
      const s = document.createElement('div'); s.className = 'panel-shard';
      const w = Math.max(16, Math.round(rect.width * (0.12 + Math.random()*0.18)));
      const h = Math.max(10, Math.round(rect.height * (0.08 + Math.random()*0.12)));
      const left = Math.round(rect.left + Math.random()*(rect.width - w));
      const top = Math.round(rect.top + Math.random()*(rect.height - h));
      s.style.width = w + 'px'; s.style.height = h + 'px';
      s.style.left = left + 'px'; s.style.top = top + 'px';
      s.style.background = bg;
      document.body.appendChild(s);
      shards.push(s);
    }

    // animate shards shortly after tumble starts
    setTimeout(()=>{
      shards.forEach((s, i)=>{
        const dx = (Math.random() - 0.5) * (window.innerWidth * 0.8);
        const dy = - (Math.random()*window.innerHeight*0.6) - 20;
        const rot = (Math.random() - 0.5) * 720;
        s.style.transform = `translate(${Math.round(dx)}px, ${Math.round(dy)}px) rotate(${rot}deg) scale(${0.9 + Math.random()*0.6})`;
        s.style.opacity = '0';
      });
    }, 420);

    // cleanup shards and hide target after animation
    setTimeout(()=>{
      try { shards.forEach(s=>s.remove()); } catch(e){}
      try { target.classList.add('panel-destroyed'); target.style.display = 'none'; } catch(e){}
    }, 1600);
  }

  // Sequentially destroy array of option elements using distinct animations
  function destroyOptionsSequential(options, cb) {
    const anims = [destroyCut, destroyCrack, destroyShred, destroyPop];
    const total = options.length;
    let idx = 0;
    function next(){
      if (idx >= total) { if (typeof cb === 'function') cb(); return; }
      const el = options[idx];
      const anim = anims[idx % anims.length];
      try { anim(el); } catch(e) { console.warn('destroy anim failed', e); el.style.visibility = 'hidden'; }
      idx++;
      // start next after 700ms so animations play one-by-one
      setTimeout(next, 700);
    }
    next();
  }

  // Animation 1: Cut in half (two clones move apart)
  function destroyCut(btn){
    const rect = btn.getBoundingClientRect();
    const half = Math.round(rect.width/2);
    // create left/right primary pieces
    const leftClone = document.createElement('div');
    const rightClone = document.createElement('div');
    [leftClone,rightClone].forEach(c=>{
      c.className='destroy-clone';
      c.style.width = rect.width+'px';
      c.style.height = rect.height+'px';
      c.style.left = rect.left+'px';
      c.style.top = rect.top+'px';
      c.style.background = window.getComputedStyle(btn).backgroundColor || '#fff';
      c.style.color = window.getComputedStyle(btn).color || '#000';
      c.style.display='flex'; c.style.alignItems='center'; c.style.justifyContent='center';
      c.style.fontWeight='700'; c.style.fontSize = window.getComputedStyle(btn).fontSize;
      c.style.overflow = 'hidden';
      document.body.appendChild(c);
    });
    leftClone.innerHTML = rightClone.innerHTML = btn.innerHTML;
    // clip halves
    leftClone.style.clipPath = `inset(0px ${half}px 0px 0px)`;
    rightClone.style.clipPath = `inset(0px 0px 0px ${half}px)`;

    // create dust particles along the cut
    const dust = [];
    for (let i=0;i<12;i++){
      const d = document.createElement('div'); d.className='panel-shard';
      const w = 6+Math.round(Math.random()*10); const h = 4+Math.round(Math.random()*6);
      const lx = rect.left + half - Math.round(Math.random()*12);
      const ty = rect.top + Math.round(Math.random()*rect.height);
      d.style.left = lx + 'px'; d.style.top = ty + 'px'; d.style.width = w + 'px'; d.style.height = h + 'px'; d.style.background = window.getComputedStyle(btn).backgroundColor || '#fff';
      d.style.opacity = '1'; d.style.transform = 'translate(0,0)'; d.style.transition = `transform ${520+Math.round(Math.random()*420)}ms cubic-bezier(.22,.9,.33,1), opacity 520ms ease`;
      document.body.appendChild(d); dust.push(d);
    }

    // animate main halves and dust
    requestAnimationFrame(()=>{
      leftClone.style.transform = `translateX(-${half + 64}px) rotate(-28deg) translateY(-24px) scale(0.94)`;
      rightClone.style.transform = `translateX(${half + 64}px) rotate(28deg) translateY(-24px) scale(0.94)`;
      leftClone.style.opacity = rightClone.style.opacity = '0';
      dust.forEach((p,i)=>{
        const dx = (Math.random()-0.5)*(160 + Math.random()*240);
        const dy = - (120 + Math.random()*200);
        const rot = (Math.random()-0.5)*480;
        p.style.transform = `translate(${Math.round(dx)}px, ${Math.round(dy)}px) rotate(${rot}deg) scale(${0.6+Math.random()*0.9})`;
        p.style.opacity = '0';
      });
    });
    setTimeout(()=>{ try{ leftClone.remove(); rightClone.remove(); dust.forEach(x=>x.remove()); } catch(e){} try{ btn.remove(); } catch(e){} }, 1000);
  }

  // Animation 2: Crack into shards (glass-like)
  function destroyCrack(btn){
    const rect = btn.getBoundingClientRect();
    const bg = window.getComputedStyle(btn).backgroundColor || '#fff';
    const shardCount = 18;
    const shards = [];
    // create radial shards
    for (let i=0;i<shardCount;i++){
      const s = document.createElement('div'); s.className='destroy-shard';
      const w = Math.max(6, Math.round(rect.width * (0.08 + Math.random()*0.12)));
      const h = Math.max(6, Math.round(rect.height * (0.06 + Math.random()*0.14)));
      // position around center
      const cx = rect.left + rect.width/2 + Math.round((Math.random()-0.5)*rect.width*0.4);
      const cy = rect.top + rect.height/2 + Math.round((Math.random()-0.5)*rect.height*0.4);
      s.style.left = cx+'px'; s.style.top = cy+'px'; s.style.width = w+'px'; s.style.height = h+'px'; s.style.background = bg; s.style.opacity='1';
      s.style.transition = `transform ${700+Math.round(Math.random()*600)}ms cubic-bezier(.22,.9,.33,1), opacity 700ms ease, filter 700ms ease`;
      document.body.appendChild(s); shards.push(s);
    }
    // crack overlay
    const overlay = document.createElement('div'); overlay.className='crack-overlay'; overlay.style.left = rect.left+'px'; overlay.style.top = rect.top+'px'; overlay.style.width = rect.width+'px'; overlay.style.height = rect.height+'px'; document.body.appendChild(overlay);
    requestAnimationFrame(()=>{
      overlay.style.opacity = '1';
      shards.forEach((s,i)=>{
        const ang = (i/Math.max(1,shardCount))*Math.PI*2 + (Math.random()-0.5)*0.8;
        const dist = 120 + Math.random()*360;
        const dx = Math.cos(ang)*dist;
        const dy = Math.sin(ang)*dist - 60 - Math.random()*120;
        const rot = (Math.random()-0.5)*720;
        s.style.transform = `translate(${Math.round(dx)}px, ${Math.round(dy)}px) rotate(${rot}deg) scale(${0.6+Math.random()})`;
        s.style.opacity='0';
        s.style.filter = 'blur(0.6px)';
      });
    });
    setTimeout(()=>{ try{ shards.forEach(s=>s.remove()); overlay.remove(); } catch(e){} try{ btn.remove(); } catch(e){} }, 1200);
  }

  // Animation 3: Shred into vertical strips
  function destroyShred(btn){
    const rect = btn.getBoundingClientRect();
    const cols = 10;
    const strips = [];
    const bg = window.getComputedStyle(btn).backgroundColor || '#fff';
    for (let i=0;i<cols;i++){
      const s = document.createElement('div'); s.className='destroy-shard';
      const w = Math.max(6, Math.round(rect.width/cols));
      const left = Math.round(rect.left + i*w);
      s.style.left = left+'px'; s.style.top = rect.top+'px'; s.style.width = w+'px'; s.style.height = rect.height+'px'; s.style.background = bg; s.style.transition = `transform ${700+Math.round(Math.random()*700)}ms cubic-bezier(.22,.9,.33,1), opacity 700ms ease`;
      document.body.appendChild(s); strips.push(s);
    }
    requestAnimationFrame(()=>{ strips.forEach((s,i)=>{ const dx = (Math.random()-0.5)*180; const dy = 140 + Math.random()*420; const rot = (Math.random()-0.5)*420; s.style.transform = `translate(${dx}px, ${dy}px) rotate(${rot}deg) perspective(400px) rotateX(${(Math.random()-0.5)*40}deg)`; s.style.opacity = '0'; }); });
    setTimeout(()=>{ try{ strips.forEach(s=>s.remove()); } catch(e){} try{ btn.remove(); } catch(e){} }, 1200);
  }

  // Animation 4: Pop & scatter
  function destroyPop(btn){
    const rect = btn.getBoundingClientRect();
    const fragCount = 20;
    const frags = [];
    for (let i=0;i<fragCount;i++){
      const f = document.createElement('div'); f.className='destroy-shard';
      const w = 6 + Math.round(Math.random()*14); const h = 6 + Math.round(Math.random()*8);
      const lx = rect.left + Math.random()*(rect.width-w); const ty = rect.top + Math.random()*(rect.height-h);
      f.style.left = lx+'px'; f.style.top = ty+'px'; f.style.width = w+'px'; f.style.height = h+'px'; f.style.background = window.getComputedStyle(btn).backgroundColor || '#fff'; f.style.transition = `transform ${600+Math.round(Math.random()*900)}ms cubic-bezier(.22,.9,.33,1), opacity 600ms ease`;
      document.body.appendChild(f); frags.push(f);
    }
    requestAnimationFrame(()=>{
      frags.forEach((f,i)=>{
        const ang = Math.random()*Math.PI*2; const dist = 80 + Math.random()*360;
        const dx = Math.cos(ang)*dist; const dy = Math.sin(ang)*dist - 60;
        const rot = (Math.random()-0.5)*720;
        f.style.transform = `translate(${Math.round(dx)}px, ${Math.round(dy)}px) rotate(${rot}deg) scale(${0.6+Math.random()*1.1})`;
        f.style.opacity = '0';
      });
    });
    setTimeout(()=>{ try{ frags.forEach(s=>s.remove()); } catch(e){} try{ btn.remove(); } catch(e){} }, 1100);
  }

})();

// Update spin strength display
if (spinStrength && spinStrengthVal) {
  spinStrengthVal.textContent = spinStrength.value;
  spinStrength.addEventListener('input', () => {
    spinStrengthVal.textContent = spinStrength.value;
  });
}

// Attempt to animate a flying clone from the source list item or overlay into #winner-slot
function animateWinnerToSlotFallback(name) {
  try {
    const slot = document.getElementById('winner-slot');
    if (!slot) return;
    // find source element: prefer large notebook, then time list, then any .name-item that contains the text
    // fallback search by text content (manual search)
    const tryFind = (selectorList) => {
      for (const sel of selectorList) {
        const candidates = document.querySelectorAll(sel);
        for (const el of candidates) {
          if ((el.textContent || '').trim() === name) return el;
        }
      }
      return null;
    };
    src = tryFind(['#names-notebook-large .name-item span', '.time-right .names-list li span', '.names-list li span', '.name-item span']);
    // If no source found, create a temporary source near center
    let srcRect;
    if (src) {
      srcRect = src.getBoundingClientRect();
    } else {
      srcRect = {
        left: window.innerWidth / 2 - 80,
        top: window.innerHeight / 2 - 20,
        width: 160,
        height: 40,
        right: window.innerWidth / 2 + 80,
        bottom: window.innerHeight / 2 + 20,
      };
    }

    const targetRect = slot.getBoundingClientRect();

    // create clone element
    const fly = document.createElement('div');
    fly.className = 'winner-fly';
    fly.textContent = name;
    document.body.appendChild(fly);

    // set initial position and style
    Object.assign(fly.style, {
      position: 'fixed',
      left: (srcRect.left) + 'px',
      top: (srcRect.top) + 'px',
      width: (srcRect.width) + 'px',
      height: (srcRect.height) + 'px',
      lineHeight: (srcRect.height) + 'px',
      zIndex: 20000,
      background: 'white',
      color: '#073a5a',
      padding: '6px 12px',
      borderRadius: '8px',
      boxShadow: '0 14px 36px rgba(0,0,0,0.22)',
      fontWeight: '800',
      transformOrigin: 'center center',
      transition: 'transform 760ms cubic-bezier(.22,.9,.33,1), left 760ms cubic-bezier(.22,.9,.33,1), top 760ms cubic-bezier(.22,.9,.33,1), width 760ms ease, height 760ms ease, opacity 220ms ease'
    });

    // compute translation and scale
    const srcCenterX = srcRect.left + srcRect.width / 2;
    const srcCenterY = srcRect.top + srcRect.height / 2;
    const tgtCenterX = targetRect.left + targetRect.width / 2;
    const tgtCenterY = targetRect.top + targetRect.height / 2;
    const dx = tgtCenterX - srcCenterX;
    const dy = tgtCenterY - srcCenterY;
    const scaleW = (targetRect.width) / Math.max(1, srcRect.width);
    const scaleH = (targetRect.height) / Math.max(1, srcRect.height);
    const scale = Math.min(scaleW, scaleH) * 0.95;

    requestAnimationFrame(() => {
      fly.style.transform = `translate(${dx}px, ${dy}px) scale(${scale})`;
      fly.style.opacity = '1';
    });

    // after transition, set winner-slot content and remove clone
    setTimeout(() => {
      try { slot.textContent = name; } catch (e) {}
      fly.style.opacity = '0';
      setTimeout(() => { try { fly.remove(); } catch (e) {} }, 220);
    }, 820);

  } catch (e) { console.warn('animateWinnerToSlotFallback failed', e); }
}

// Animate removing the name from the Time notebook, then fly it into the winner slot.
function animateRemoveThenSlot(name) {
  try {
    const slot = document.getElementById('winner-slot');
    if (!slot) return;

    // find source list item element (look in time list first, then large notebook)
    const tryFind = (selectorList) => {
      for (const sel of selectorList) {
        const candidates = document.querySelectorAll(sel);
        for (const el of candidates) {
          const span = el.querySelector('span');
          if (span && (span.textContent || '').trim() === String(name).trim()) return el;
        }
      }
      return null;
    };

    const src = tryFind(['#time-names-list .name-item', '#names-notebook-large .name-item', '.names-list .name-item', '.name-item']);
    let srcRect;
    if (src) srcRect = src.getBoundingClientRect();
    else {
      srcRect = { left: window.innerWidth/2 - 80, top: window.innerHeight/2 - 20, width: 160, height: 40 };
    }

    // create a flying clone to animate toward the slot
    const fly = document.createElement('div');
    fly.className = 'winner-fly';
    fly.textContent = name;
    document.body.appendChild(fly);
    Object.assign(fly.style, {
      position: 'fixed',
      left: (srcRect.left) + 'px',
      top: (srcRect.top) + 'px',
      width: (srcRect.width) + 'px',
      height: (srcRect.height) + 'px',
      lineHeight: (srcRect.height) + 'px',
      zIndex: 20000,
      background: '#ffffff',
      color: '#073a5a',
      padding: '6px 12px',
      borderRadius: '8px',
      boxShadow: '0 14px 36px rgba(0,0,0,0.22)',
      fontWeight: '800',
      transformOrigin: 'center center',
      transition: 'transform 760ms cubic-bezier(.22,.9,.33,1), left 760ms cubic-bezier(.22,.9,.33,1), top 760ms cubic-bezier(.22,.9,.33,1), width 760ms ease, height 760ms ease, opacity 220ms ease'
    });

    // animate source removal (if present): shrink & fade, then remove from DOM and data
    if (src) {
      // snapshot rect already taken
      src.style.transition = 'transform 420ms ease, opacity 420ms ease, height 420ms ease, margin 420ms ease';
      src.style.transformOrigin = 'left center';
      src.style.transform = 'translateX(-24px) scale(0.96)';
      src.style.opacity = '0';
      // collapse height so the list visually removes the gap
      src.style.height = srcRect.height + 'px';
      src.style.overflow = 'hidden';
      setTimeout(() => {
        // remove from data array (first matching instance)
        const idx = timePickNames.indexOf(name);
        if (idx >= 0) timePickNames.splice(idx, 1);
        // remove DOM element and re-render to keep indexes consistent
        try { src.remove(); } catch (e) {}
        renderTimePickNames();
      }, 420);
    } else {
      // if no source, ensure it's removed from data regardless
      const idx = timePickNames.indexOf(name);
      if (idx >= 0) {
        timePickNames.splice(idx, 1);
        renderTimePickNames();
      }
    }

    // determine target: prefer the "Winners" label in the Time controls, else fall back to #winner-slot
    let targetEl = null;
    try {
      const labels = Array.from(document.querySelectorAll('label'));
      for (const l of labels) {
        if ((l.textContent || '').trim().toLowerCase() === 'winners') { targetEl = l; break; }
      }
    } catch (e) {}
    if (!targetEl) targetEl = document.getElementById('winner-slot') || slot;

    // Sequence:
    // 1) animate fly to center of screen and grow
    // 2) hold for 3s
    // 3) animate fly to target winner area and finalize

    // prepare fly as the specialized time-winner element
    fly.classList.add('time-winner-fly', 'small');

    // build 20 candidate positions (percent x/y of viewport)
    const candidates = [
      {x:6,y:10},{x:18,y:8},{x:34,y:6},{x:50,y:6},{x:66,y:6},{x:82,y:8},{x:94,y:10},
      {x:6,y:30},{x:18,y:22},{x:34,y:18},{x:66,y:18},{x:82,y:22},{x:94,y:30},
      {x:6,y:60},{x:18,y:54},{x:34,y:50},{x:66,y:50},{x:82,y:54},{x:94,y:60},
      {x:50,y:88}
    ];

    // gather rects to avoid: source list, large notebook, winner slot, time container, names lists
    const avoidSelectors = ['#time-names-list','#names-notebook-large','.names-list','#winner-slot','#time-container','#wheel-screen','.container'];
    const avoidRects = [];
    avoidSelectors.forEach(sel => {
      try {
        const el = document.querySelector(sel);
        if (el) avoidRects.push(el.getBoundingClientRect());
      } catch(e){}
    });
    // also avoid the source rect and target rect
    const targetRect = targetEl.getBoundingClientRect();
    if (srcRect) avoidRects.push(srcRect);
    avoidRects.push(targetRect);

    const flyW = srcRect.width || 160;
    const flyH = srcRect.height || 40;

    function rectsOverlap(a,b,margin=8){
      if (!a || !b) return false;
      return !(a.left + a.width - margin < b.left + margin || a.left + margin > b.left + b.width - margin || a.top + a.height - margin < b.top + margin || a.top + margin > b.top + b.height - margin);
    }

    // shuffle candidates
    for (let i = candidates.length -1; i>0; i--){ const j = Math.floor(Math.random()*(i+1)); [candidates[i], candidates[j]] = [candidates[j], candidates[i]]; }

    let chosen = null;
    for (const c of candidates){
      const cx = Math.round(window.innerWidth * (c.x/100));
      const cy = Math.round(window.innerHeight * (c.y/100));
      const candRect = { left: cx - flyW/2, top: cy - flyH/2, width: flyW, height: flyH };
      let bad = false;
      for (const ar of avoidRects){ if (rectsOverlap(candRect, ar, 12)) { bad = true; break; } }
      if (!bad) { chosen = {left: candRect.left, top: candRect.top, cx, cy}; break; }
    }

    // fallback to top middle if none found
    if (!chosen) {
      chosen = { left: Math.round(window.innerWidth/2 - flyW/2), top: Math.round(window.innerHeight*0.08), cx: Math.round(window.innerWidth/2), cy: Math.round(window.innerHeight*0.08) };
    }

    // animate to chosen safe spot (scale up a bit)
    requestAnimationFrame(() => {
      fly.style.left = Math.round(chosen.left) + 'px';
      fly.style.top = Math.round(chosen.top) + 'px';
      fly.style.transform = 'translate(-50%,-50%) scale(2.2)';
      // hold at safe spot for 3s
      setTimeout(() => {
        // now animate to final target
        const finalRect = targetEl.getBoundingClientRect();
        const tgtLeft = Math.round(finalRect.left + finalRect.width/2 - flyW/2);
        const tgtTop = Math.round(finalRect.top + finalRect.height/2 - flyH/2);
        fly.style.left = tgtLeft + 'px';
        fly.style.top = tgtTop + 'px';
        fly.style.transform = 'translate(-50%,-50%) scale(1)';
        // after transition, place name into target and cleanup
        setTimeout(() => {
          try {
            if (targetEl && targetEl.tagName && targetEl.tagName.toLowerCase() === 'label') {
              let badge = targetEl.parentElement.querySelector('.small-winner-badge');
              if (!badge) {
                badge = document.createElement('span');
                badge.className = 'small-winner-badge';
                targetEl.parentElement.appendChild(badge);
              }
              badge.textContent = name;
              badge.classList.add('pulse');
              setTimeout(()=> badge.classList.remove('pulse'), 1000);
            } else if (targetEl && targetEl.id === 'winner-slot') {
              targetEl.textContent = name;
            } else {
              try { slot.textContent = name; } catch (e) {}
            }
          } catch (e) {}
          fly.style.opacity = '0';
          setTimeout(()=>{ try{ fly.remove(); }catch(e){} }, 220);
        }, 760);
      }, 3000);
    });

  } catch (e) { console.warn('animateRemoveThenSlot failed', e); }
}

// Spin-to-index handler (time-based spin to land on chosen index)
async function spinToIndex(targetIndex){
  if (spinning || names.length === 0) return;
  const idx = Math.max(0, Math.min(names.length - 1, parseInt(targetIndex)));
  const twoPi = Math.PI*2;
  const slice = twoPi / Math.max(1, names.length);
  const pointerAngle = -Math.PI/2;
  const targetAngle = pointerAngle - ((idx * slice) + slice/2);
  // add a few full rotations based on strength
  let strength = spinStrength && spinStrength.value ? parseFloat(spinStrength.value) : 6;
  const rotations = Math.max(2, Math.round(strength));
  const finalRotation = targetAngle - (Math.PI*2)*rotations;
  const duration = 3000 + (rotations-2)*400; // ms
  // animate rotation to finalRotation using time-based easing
  const start = performance.now();
  const startRot = rotation;
  spinning = true; // prevent other spins
  function step(now){
    const t = Math.min(1, (now - start)/duration);
    const ease = 1 - Math.pow(1 - t, 3); // easeOutCubic
    rotation = startRot + (finalRotation - startRot) * ease;
    drawWheel();
    // play ticks when crossing segments (approx)
    if (t < 1) requestAnimationFrame(step);
    else {
      spinning = false;
      // finalize: set lastSelectedIndex, show winner
      lastSelectedIndex = idx;
      resultNameEl.textContent = names[idx];
      setTimeout(()=> showWinner(names[idx]), 300);
    }
  }
  requestAnimationFrame(step);
}

if (spinToIndexBtn && spinTargetInput) {
  spinToIndexBtn.addEventListener('click', ()=>{
    const v = parseInt(spinTargetInput.value);
    if (isNaN(v)) return alert('Enter a valid index');
    spinToIndex(v);
  });
}

// Keyboard accessibility: space to spin
if (spinA11y) {
  spinA11y.addEventListener('change', ()=>{
    if (spinA11y.checked) {
      window.addEventListener('keydown', a11yKey);
    } else {
      window.removeEventListener('keydown', a11yKey);
    }
  });
}
function a11yKey(e){
  if (e.code === 'Space') {
    e.preventDefault();
    const sc = document.getElementById('spin-large') || document.getElementById('spin-button');
    if (sc) sc.click();
  }
}

// Tick sound toggle default handled by markup; ensure audio context resumed on user gesture
window.addEventListener('click', ()=> { if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume(); }, { once: true });

// Tutorial overlay handlers: wire start/close and persist "don't show again"
window.addEventListener('DOMContentLoaded', () => {
  const overlay = document.getElementById('wheel-tutorial-overlay');
  if (!overlay) return;
  const startBtn = document.getElementById('tutorial-start');
  const closeBtn = document.getElementById('tutorial-close');
  const hideChk = document.getElementById('tutorial-hide-checkbox');
  if (startBtn) startBtn.addEventListener('click', () => {
    // Play the new hero zoom + confetti transition, then persist preference and enter wheel
    startBtn.disabled = true; if (closeBtn) closeBtn.disabled = true;
    const demoCanvas = document.getElementById('tutorial-wheel-canvas');
    const card = overlay.querySelector('.tutorial-card');
    // promote canvas to fixed center so it can hero-zoom
    if (demoCanvas) {
      // remember inline styles to restore later
      const prev = { position: demoCanvas.style.position || '', left: demoCanvas.style.left || '', top: demoCanvas.style.top || '', transform: demoCanvas.style.transform || '', zIndex: demoCanvas.style.zIndex || '', width: demoCanvas.style.width || '', height: demoCanvas.style.height || '' };
      demoCanvas.dataset.__prev = JSON.stringify(prev);
      demoCanvas.style.position = 'fixed';
      demoCanvas.style.left = '50%';
      demoCanvas.style.top = '50%';
      demoCanvas.style.transform = 'translate(-50%,-50%) scale(1)';
      demoCanvas.style.zIndex = '10060';
      // force reflow then animate — pick one of 10 variants (tut-hero or tut-var-2..tut-var-10)
      const variants = ['tut-hero','tut-var-2','tut-var-3','tut-var-4','tut-var-5','tut-var-6','tut-var-7','tut-var-8','tut-var-9','tut-var-10'];
      const pick = variants[Math.floor(Math.random()*variants.length)];
      demoCanvas.dataset.__tutVariant = pick;
      void demoCanvas.offsetWidth;
      demoCanvas.classList.add(pick);
    }
    if (card) card.classList.add('tut-card-exit');
    // small delay before confetti to let hero motion begin
    setTimeout(()=>{ try { createConfetti(); } catch(e){} }, 360);
    // complete after animation
    setTimeout(() => {
      try { if (hideChk && hideChk.checked) localStorage.setItem('seenWheelTutorial_v1', '1'); } catch (e){}
      // cleanup demo canvas styles
      if (demoCanvas) {
        try {
          const prev = JSON.parse(demoCanvas.dataset.__prev || '{}');
          try { const added = demoCanvas.dataset.__tutVariant; if (added) demoCanvas.classList.remove(added); } catch(e){}
          demoCanvas.style.position = prev.position || '';
          demoCanvas.style.left = prev.left || '';
          demoCanvas.style.top = prev.top || '';
          demoCanvas.style.transform = prev.transform || '';
          demoCanvas.style.zIndex = prev.zIndex || '';
          demoCanvas.style.width = prev.width || '';
          demoCanvas.style.height = prev.height || '';
          delete demoCanvas.dataset.__prev;
        } catch (e){}
      }
      if (card) card.classList.remove('tut-card-exit');
      overlay.hidden = true;
      try { switchMode('wheel'); } catch (e) {}
    }, 920);
  });
  if (closeBtn) closeBtn.addEventListener('click', () => { overlay.hidden = true; });
});

// Time tutorial wiring
window.addEventListener('DOMContentLoaded', () => {
  const overlay = document.getElementById('time-tutorial-overlay');
  if (!overlay) return;
  const startBtn = document.getElementById('time-tutorial-start');
  const closeBtn = document.getElementById('time-tutorial-close');
  const hideChk = document.getElementById('time-tutorial-hide-checkbox');
  if (startBtn) startBtn.addEventListener('click', () => {
    startBtn.disabled = true; if (closeBtn) closeBtn.disabled = true;
    const demo = document.getElementById('tutorial-time-canvas');
    const card = overlay.querySelector('.tutorial-card');
    if (demo) {
      const prev = { position: demo.style.position || '', left: demo.style.left || '', top: demo.style.top || '', transform: demo.style.transform || '', zIndex: demo.style.zIndex || '' };
      demo.dataset.__prev = JSON.stringify(prev);
      demo.style.position = 'fixed'; demo.style.left = '50%'; demo.style.top = '50%'; demo.style.transform = 'translate(-50%,-50%) scale(1)'; demo.style.zIndex = '10060';
      // pick same set of variants as wheel tutorial and store for cleanup
      const variants = ['tut-hero','tut-var-2','tut-var-3','tut-var-4','tut-var-5','tut-var-6','tut-var-7','tut-var-8','tut-var-9','tut-var-10'];
      const pick = variants[Math.floor(Math.random()*variants.length)];
      demo.dataset.__tutVariant = pick;
      void demo.offsetWidth; demo.classList.add(pick);
    }
    if (card) card.classList.add('tut-card-exit');
    setTimeout(()=>{ try { createConfetti(); } catch(e){} }, 360);
    setTimeout(() => {
      try { if (hideChk && hideChk.checked) localStorage.setItem('seenTimeTutorial_v1', '1'); } catch (e){}
      if (demo) {
        try { const prev = JSON.parse(demo.dataset.__prev || '{}'); try { const added = demo.dataset.__tutVariant; if (added) demo.classList.remove(added); } catch(e){}; demo.style.position = prev.position||''; demo.style.left = prev.left||''; demo.style.top = prev.top||''; demo.style.transform = prev.transform||''; demo.style.zIndex = prev.zIndex||''; delete demo.dataset.__prev; } catch(e){}
      }
      if (card) card.classList.remove('tut-card-exit');
      overlay.hidden = true;
      try { switchMode('time'); } catch (e) {}
    }, 920);
  });
  if (closeBtn) closeBtn.addEventListener('click', () => { overlay.hidden = true; });
});

// Palette tutorial wiring
window.addEventListener('DOMContentLoaded', () => {
  const overlay = document.getElementById('palette-tutorial-overlay');
  if (!overlay) return;
  const startBtn = document.getElementById('palette-tutorial-start');
  const closeBtn = document.getElementById('palette-tutorial-close');
  const hideChk = document.getElementById('palette-tutorial-hide-checkbox');
  if (startBtn) startBtn.addEventListener('click', () => {
    startBtn.disabled = true; if (closeBtn) closeBtn.disabled = true;
    const demo = document.getElementById('tutorial-palette-canvas');
    const card = overlay.querySelector('.tutorial-card');
    if (demo) {
      const prev = { position: demo.style.position || '', left: demo.style.left || '', top: demo.style.top || '', transform: demo.style.transform || '', zIndex: demo.style.zIndex || '' };
      demo.dataset.__prev = JSON.stringify(prev);
      demo.style.position = 'fixed'; demo.style.left = '50%'; demo.style.top = '50%'; demo.style.transform = 'translate(-50%,-50%) scale(1)'; demo.style.zIndex = '10060';
      const variants = ['tut-hero','tut-var-2','tut-var-3','tut-var-4','tut-var-5','tut-var-6','tut-var-7','tut-var-8','tut-var-9','tut-var-10'];
      const pick = variants[Math.floor(Math.random()*variants.length)];
      demo.dataset.__tutVariant = pick; void demo.offsetWidth; demo.classList.add(pick);
    }
    if (card) card.classList.add('tut-card-exit');
    setTimeout(()=>{ try { createConfetti(); } catch(e){} }, 360);
    setTimeout(() => {
      try { if (hideChk && hideChk.checked) localStorage.setItem('seenPaletteTutorial_v1', '1'); } catch (e){}
      if (demo) {
        try { const prev = JSON.parse(demo.dataset.__prev || '{}'); try { const added = demo.dataset.__tutVariant; if (added) demo.classList.remove(added); } catch(e){}; demo.style.position = prev.position||''; demo.style.left = prev.left||''; demo.style.top = prev.top||''; demo.style.transform = prev.transform||''; demo.style.zIndex = prev.zIndex||''; delete demo.dataset.__prev; } catch(e){}
      }
      if (card) card.classList.remove('tut-card-exit');
      overlay.hidden = true;
      try { switchMode('palette'); } catch (e) {}
    }, 920);
  });
  if (closeBtn) closeBtn.addEventListener('click', () => { overlay.hidden = true; });
});

// --- Camera behavior (simple zoom-to-random-area to simulate choosing a person) ---
async function startCamera(){
  try {
    const constraints = { video: { facingMode: camFacing }, audio: false };
    camStream = await navigator.mediaDevices.getUserMedia(constraints);
    if (camVideo) {
      camVideo.srcObject = camStream;
      camVideo.play().catch(()=>{});
    }
    if (camStopBtn) camStopBtn.disabled = false;
    if (camCaptureBtn) camCaptureBtn.disabled = false;
    // size overlay to match video when metadata loads
    if (camVideo && camOverlay) {
      camVideo.addEventListener('loadedmetadata', () => resizeCameraOverlay());
    }
  } catch (err) {
    alert('Camera access denied or unavailable.');
  }
}

function stopCamera(){
  if (camStream) {
    camStream.getTracks().forEach(t => t.stop());
    camStream = null;
  }
  if (camVideo) camVideo.srcObject = null;
  if (camCaptureBtn) camCaptureBtn.disabled = true;
  if (camStopBtn) camStopBtn.disabled = true;
  // clear overlay
  if (camOverlay) {
    const ctx = camOverlay.getContext('2d'); if (ctx) ctx.clearRect(0,0,camOverlay.width, camOverlay.height);
  }
}

if (camStartBtn) camStartBtn.addEventListener('click', startCamera);
if (camStopBtn) camStopBtn.addEventListener('click', stopCamera);

if (camFlipBtn) camFlipBtn.addEventListener('click', async ()=>{
  camFacing = camFacing === 'user' ? 'environment' : 'user';
  stopCamera();
  await startCamera();
});

if (camMirrorBtn) camMirrorBtn.addEventListener('click', ()=>{
  camMirrored = !camMirrored;
  if (camVideo) camVideo.style.transform = camMirrored ? 'scaleX(-1)' : 'scaleX(1)';
});

// Camera capture is handled by camera-fix.js which binds a safer implementation.
// Avoid calling the older pickRandomFromCamera to prevent face-api model errors.
if (camCaptureBtn) {
  try { camCaptureBtn.replaceWith(camCaptureBtn.cloneNode(true)); } catch(e) {}
}

// utility: resize overlay canvas to match video display size
function resizeCameraOverlay(){
  if (!camVideo || !camOverlay) return;
  const rect = camVideo.getBoundingClientRect();
  // use integer pixel positions to avoid sub-pixel hairlines
  const left = Math.round(rect.left);
  const top = Math.round(rect.top);
  const width = Math.round(rect.width);
  const height = Math.round(rect.height);
  // scale internal canvas by devicePixelRatio for crisp drawing
  const dpr = window.devicePixelRatio || 1;
  camOverlay.style.left = `${left}px`;
  camOverlay.style.top = `${top}px`;
  camOverlay.style.width = `${width}px`;
  camOverlay.style.height = `${height}px`;
  camOverlay.width = Math.max(1, Math.round(width * dpr));
  camOverlay.height = Math.max(1, Math.round(height * dpr));
  // ensure no border/shadow that could cause a visible line
  camOverlay.style.border = 'none';
  camOverlay.style.boxShadow = 'none';
  camOverlay.style.background = 'transparent';
  camOverlay.style.borderRadius = '0';
  const ctx = camOverlay.getContext('2d');
  if (ctx) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, camOverlay.width, camOverlay.height);
  }
}

// Forward to the improved camera picker implementation when available
async function pickRandomFromCamera(){
  if (typeof window.pickRandomFromCameraFixed === 'function') {
    return window.pickRandomFromCameraFixed();
  }
  // If the fixed implementation is not present for any reason, show a polite message.
  return alert('Camera picker not available. Please reload the page.');
}

async function runCameraCountdown(sec){
  sec = Math.max(0, Math.min(10, sec));
  if (!camOverlay || !camVideo) return new Promise(r => setTimeout(r, sec*1000));
  const ctx = camOverlay.getContext('2d');
  for (let t = sec; t > 0; t--) {
    resizeCameraOverlay();
    const dpr = window.devicePixelRatio || 1;
    const oW = camOverlay.width / dpr;
    const oH = camOverlay.height / dpr;
    ctx.clearRect(0,0,oW, oH);
    ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fillRect(0,0,oW, oH);
    ctx.fillStyle = '#fff'; ctx.font = 'bold 80px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(String(t), oW/2, oH/2);
    await new Promise(r => setTimeout(r, 1000));
  }
  // clear overlay
  const dpr2 = window.devicePixelRatio || 1;
  ctx.clearRect(0,0, camOverlay.width / dpr2, camOverlay.height / dpr2);
}

function showCameraSnapshot(dataUrl){
  if (!camResultEl) return;
  camResultEl.innerHTML = '';
  const img = document.createElement('img'); img.src = dataUrl; img.style.maxWidth = '220px'; img.style.borderRadius = '8px'; img.style.boxShadow = '0 8px 20px rgba(0,0,0,0.4)';
  const dl = document.createElement('a'); dl.href = dataUrl; dl.download = 'snapshot.png'; dl.textContent = 'Download snapshot'; dl.style.display = 'block'; dl.style.marginTop = '8px'; dl.style.color = '#fff';
  camResultEl.appendChild(img); camResultEl.appendChild(dl);
}

// initial setup
// removed old undefined call to setModeBackground — not needed

// Groupmates panel behavior
(function(){
  const btn = document.getElementById('groupmates-btn');
  const panel = document.getElementById('groupmates-panel');
  const closeBtn = document.getElementById('groupmates-close');
  if (!btn || !panel) return;

  function openPanel(){
    panel.hidden = false;
    btn.setAttribute('aria-expanded', 'true');
    // trap focus briefly
    panel.querySelector('.bb-close')?.focus();
  }
  function closePanel(){
    panel.hidden = true;
    btn.setAttribute('aria-expanded', 'false');
    btn.focus();
  }

  btn.addEventListener('click', (e)=>{
    if (panel.hidden) openPanel(); else closePanel();
  });
  closeBtn?.addEventListener('click', closePanel);

  // click outside to close
  document.addEventListener('click', (e)=>{
    if (panel.hidden) return;
    if (e.target === panel || panel.contains(e.target) || e.target === btn) return;
    closePanel();
  });

  // ESC to close
  window.addEventListener('keydown', (e)=>{ if (e.key === 'Escape' && !panel.hidden) closePanel(); });
})();

// Palette spinner is handled by the idempotent IIFE below. That single implementation
// performs rotation, snapping and updates the UI. Removing the duplicate ensures
// the image stays at its final rotation after a spin and can be spun again.

/* Palette spinner setup (idempotent) --------------------------------------------------
   Palette wheel spinner with custom colors
*/
if (!window.__paletteSpinnerInstalled) {
  window.__paletteSpinnerInstalled = true;

  (function(){
    const paletteCanvas = document.getElementById('palette-canvas');
    const paletteSpinBtn = document.getElementById('palette-spin-btn');
    const colorCountInput = document.getElementById('palette-color-count');
    const randomizeColorsBtn = document.getElementById('palette-randomize-colors');
    const colorInputsDiv = document.getElementById('palette-color-inputs');
    const paletteDurationInput = document.getElementById('palette-spin-duration');
    const paletteRandomizeBtn = document.getElementById('palette-randomize-duration-btn');
    const pickedColorEl = document.getElementById('palette-picked-color');
    const pickedSwatchEl = document.getElementById('palette-picked-swatch');
    const winnerEl = document.getElementById('palette-winner');
    
    if (!paletteCanvas || !paletteSpinBtn) return;
    
    const ctx = paletteCanvas.getContext('2d');
    let colors = ['#FF5252', '#4CAF50', '#2196F3', '#FFC107', '#9C27B0', '#FF9800'];
    let pRotation = 0;
    let pAngularVelocity = 0;
    let pSpinning = false;
    let pickedColorIdx = 0;

    function getDefaultColors(count) {
      const defaultColors = ['#FF5252', '#FF1744', '#FF6E40', '#FFC107', '#FFEA00', '#76FF03', '#00FF00', '#00BCD4', '#2196F3', '#1E90FF', '#7B1FA2', '#9C27B0'];
      return defaultColors.slice(0, count);
    }

    function generateRandomColors(count) {
      const colors = [];
      for (let i = 0; i < count; i++) {
        const hue = (i / count) * 360;
        const sat = 100;
        const light = 50;
        colors.push(`hsl(${hue}, ${sat}%, ${light}%)`);
      }
      return colors;
    }

    function renderColorInputs() {
      colorInputsDiv.innerHTML = '';
      colors.forEach((color, i) => {
        const input = document.createElement('input');
        input.type = 'color';
        input.value = rgbToHex(color);
        input.addEventListener('change', (e) => {
          colors[i] = e.target.value;
          drawWheel();
        });
        colorInputsDiv.appendChild(input);
      });
    }

    function rgbToHex(color) {
      if (color.startsWith('#')) return color;
      const ctx2 = document.createElement('canvas').getContext('2d');
      ctx2.fillStyle = color;
      return ctx2.fillStyle;
    }

    function drawWheel() {
      const size = paletteCanvas.width;
      const radius = size / 2;
      const sliceAngle = (Math.PI * 2) / colors.length;

      ctx.clearRect(0, 0, size, size);
      
      // Draw background
      ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
      ctx.beginPath();
      ctx.arc(radius, radius, radius, 0, Math.PI * 2);
      ctx.fill();
      
      ctx.save();
      ctx.translate(radius, radius);
      ctx.rotate(pRotation);

      colors.forEach((color, i) => {
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, radius - 2, i * sliceAngle, (i + 1) * sliceAngle);
        ctx.closePath();
        ctx.fillStyle = color;
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.3)';
        ctx.lineWidth = 2;
        ctx.stroke();
      });

      ctx.restore();
    }

    function updateColorInputCount() {
      const count = Math.max(2, Math.min(12, parseInt(colorCountInput.value) || 6));
      if (count !== colors.length) {
        colors = getDefaultColors(count);
        drawWheel();
        renderColorInputs();
      }
    }

    function animatePalette() {
      if (!pSpinning) return;
      pRotation += pAngularVelocity;
      pAngularVelocity *= 0.98;
      if (Math.abs(pAngularVelocity) < 0.0005) {
        pSpinning = false;
        pAngularVelocity = 0;
        const sliceAngle = (Math.PI * 2) / colors.length;
        const twoPi = Math.PI * 2;
        const current = ((pRotation % twoPi) + twoPi) % twoPi;
        pickedColorIdx = Math.floor(((-current + twoPi) % twoPi) / sliceAngle) % colors.length;
        
        snapToSegment();
        return;
      }
      drawWheel();
      requestAnimationFrame(animatePalette);
    }

    function snapToSegment() {
      const twoPi = Math.PI * 2;
      const sliceAngle = twoPi / colors.length;
      const pointerAngle = -Math.PI/2;
      const targetAngle = pointerAngle - ((pickedColorIdx * sliceAngle) + sliceAngle / 2);
      const current = ((pRotation % twoPi) + twoPi) % twoPi;
      let diff = (targetAngle - current);
      while (diff > Math.PI) diff -= twoPi;
      while (diff < -Math.PI) diff += twoPi;
      
      const snapDuration = 400;
      const start = performance.now();
      const startRot = pRotation;
      
      function snap(now) {
        const t = Math.min(1, (now - start) / snapDuration);
        const ease = 1 - Math.pow(1 - t, 3);
        pRotation = startRot + diff * ease;
        drawWheel();
        if (t < 1) requestAnimationFrame(snap);
        else {
          updatePickedColor();
        }
      }
      requestAnimationFrame(snap);
    }

    function updatePickedColor() {
      const color = colors[pickedColorIdx];
      const hexColor = rgbToHex(color);
      pickedColorEl.textContent = hexColor;
      pickedSwatchEl.style.backgroundColor = hexColor;
      if (winnerEl) {
        winnerEl.innerHTML = `<strong>Picked:</strong> ${hexColor}`;
      }
    }

    colorCountInput.addEventListener('change', updateColorInputCount);
    
    randomizeColorsBtn.addEventListener('click', () => {
      colors = generateRandomColors(colors.length);
      drawWheel();
      renderColorInputs();
    });

    if (paletteRandomizeBtn) {
      paletteRandomizeBtn.addEventListener('click', () => {
        const randomDuration = Math.floor(Math.random() * 10) + 1;
        if (paletteDurationInput) paletteDurationInput.value = randomDuration;
      });
    }

    paletteSpinBtn.addEventListener('click', () => {
      if (pSpinning || colors.length === 0) return;
      const duration = parseFloat(paletteDurationInput.value) || 5;
      const spins = 3 + Math.random() * 2;
      pAngularVelocity = (spins * Math.PI * 2) / 120;
      pAngularVelocity += (Math.random() - 0.5) * 0.02;
      pSpinning = true;
      requestAnimationFrame(animatePalette);
    });

    drawWheel();
    renderColorInputs();
    updatePickedColor();
  })();
}

// CHEAT: Tic-Tac-Toe — type "tictactoe" anywhere (not while typing in inputs) to open the mini-game
(function(){
  const CHEAT = 'tictactoe';
  let buf = '';

  document.addEventListener('keydown', (e) => {
    const el = document.activeElement;
    if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)) return;
    const key = (e.key || '').toLowerCase();
    if (!key || key.length !== 1) return;
    buf += key;
    if (buf.length > CHEAT.length) buf = buf.slice(-CHEAT.length);
    if (buf === CHEAT) {
      buf = '';
      openTicTacToe();
    }
  });

  function openTicTacToe(){
    if (document.getElementById('tictactoe-overlay')) {
      const ov = document.getElementById('tictactoe-overlay');
      ov.style.display = 'flex';
      return;
    }

    const ov = document.createElement('div');
    ov.id = 'tictactoe-overlay';
    const stats = JSON.parse(localStorage.getItem('ttt_stats') || '{"X":0,"O":0,"D":0}');
    ov.innerHTML = `
      <div class="ttt-panel">
        <button id="ttt-close" class="bb-close" aria-label="Close">✕</button>
        <div class="ttt-top">
          <div>
            <div class="ttt-title">Tic Tac Toe</div>
            <div class="ttt-status">Turn: <span id="ttt-turn">X</span></div>
          </div>
          <div class="ttt-stats">X: <span id="ttt-xwins">${stats.X}</span> • O: <span id="ttt-owins">${stats.O}</span> • Draws: <span id="ttt-draws">${stats.D}</span></div>
          <button id="ttt-restart" class="bb-restart">Restart</button>
        </div>
        <div id="ttt-board" class="ttt-board" role="grid" aria-label="Tic Tac Toe board"></div>
        <div id="ttt-msg" class="bb-msg"></div>
      </div>`;

    document.body.appendChild(ov);
    document.body.classList.add('home-open'); // lock scroll
    initTicTacToe(ov);
  }

  function initTicTacToe(ov){
    const boardEl = document.getElementById('ttt-board');
    const turnEl = document.getElementById('ttt-turn');
    const msgEl = document.getElementById('ttt-msg');
    const xWinsEl = document.getElementById('ttt-xwins');
    const oWinsEl = document.getElementById('ttt-owins');
    const drawsEl = document.getElementById('ttt-draws');
    const closeBtn = document.getElementById('ttt-close');
    const restartBtn = document.getElementById('ttt-restart');

    let state = Array(9).fill(null);
    let current = 'X';
    let gameOver = false;

    function renderBoard(){
      boardEl.innerHTML = '';
      for (let i=0;i<9;i++){
        const cell = document.createElement('button');
        cell.className = 'ttt-cell';
        cell.dataset.i = i;
        cell.setAttribute('aria-label', 'cell ' + i);
        if (state[i]) { cell.classList.add(state[i].toLowerCase()); cell.textContent = state[i]; }
        cell.onclick = ()=> handleCell(i);
        boardEl.appendChild(cell);
      }
    }

    function handleCell(i){
      if (gameOver) return;
      if (state[i]) return;
      state[i] = current;
      renderBoard();
      const win = checkWin();
      if (win) { gameOver = true; msgEl.textContent = current + ' Wins!'; highlightWin(win); updateStatsWin(current); return; }
      if (state.every(v=>v!==null)) { gameOver=true; msgEl.textContent = 'Draw'; updateStatsDraw(); return; }
      current = (current === 'X') ? 'O' : 'X';
      turnEl.textContent = current;
      msgEl.textContent = '';
    }

    function checkWin(){
      const lines = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
      for (let l of lines){
        const [a,b,c] = l;
        if (state[a] && state[a] === state[b] && state[a] === state[c]) return l;
      }
      return null;
    }

    function highlightWin(line){
      // Add win class and staggered cell animations
      line.forEach((i, idx)=>{
        const cell = boardEl.querySelector(`.ttt-cell[data-i="${i}"]`);
        if (cell) {
          cell.classList.add('win');
          cell.style.animation = `tttCellWin 700ms cubic-bezier(.22,.9,.33,1) ${idx*120}ms both`;
        }
      });

      // Show a small banner on the panel
      let banner = ov.querySelector('.ttt-win-banner');
      if (!banner) {
        banner = document.createElement('div');
        banner.className = 'ttt-win-banner show';
        banner.textContent = state[line[0]] + ' Wins!';
        ov.querySelector('.ttt-panel').appendChild(banner);
      } else {
        banner.textContent = state[line[0]] + ' Wins!';
        banner.classList.remove('dismiss');
        banner.classList.add('show');
      }

      createConfetti();
      if (typeof showWinner === 'function') showWinner(state[line[0]] + ' (Tic Tac Toe)');

      // cleanup after a short delay
      setTimeout(()=>{
        if (banner) { banner.classList.add('dismiss'); setTimeout(()=> banner.remove(), 420); }
        line.forEach((i)=>{ const cell = boardEl.querySelector(`.ttt-cell[data-i="${i}"]`); if (cell) { cell.style.animation = ''; } });
      }, 2500);
    }

    function updateStatsWin(player){
      const stats = JSON.parse(localStorage.getItem('ttt_stats') || '{"X":0,"O":0,"D":0}');
      stats[player] = (stats[player]||0) + 1;
      localStorage.setItem('ttt_stats', JSON.stringify(stats));
      xWinsEl.textContent = stats.X;
      oWinsEl.textContent = stats.O;
    }

    function updateStatsDraw(){
      const stats = JSON.parse(localStorage.getItem('ttt_stats') || '{"X":0,"O":0,"D":0}');
      stats.D = (stats.D||0) + 1;
      localStorage.setItem('ttt_stats', JSON.stringify(stats));
      drawsEl.textContent = stats.D;
    }

    function restart(){
      state = Array(9).fill(null);
      current = 'X';
      gameOver = false;
      turnEl.textContent = current;
      msgEl.textContent = '';
      const gg = ov.querySelector('.bb-gameover'); if (gg) gg.remove();
      const banner = ov.querySelector('.ttt-win-banner'); if (banner) banner.remove();
      // clear win classes/animations
      boardEl.querySelectorAll('.ttt-cell').forEach(c => { c.classList.remove('win'); c.style.animation = ''; });
      renderBoard();
    }

    closeBtn.addEventListener('click', ()=>{ ov.remove(); document.body.classList.remove('home-open'); });
    restartBtn.addEventListener('click', ()=>{ restart(); });

    // initial render
    renderBoard();
  }

})();

// CHEAT: Connect 4 — type "connect4" anywhere (not while typing in inputs) to open the mini-game
(function(){
  const CHEAT = 'connect4';
  let buf = '';

  document.addEventListener('keydown', (e) => {
    const el = document.activeElement;
    if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)) return;
    const key = (e.key || '').toLowerCase();
    if (!key || key.length !== 1) return;
    buf += key;
    if (buf.length > CHEAT.length) buf = buf.slice(-CHEAT.length);
    if (buf === CHEAT) { buf = ''; openConnect4(); }
  });

  function openConnect4(){
    if (document.getElementById('connect4-overlay')) {
      const ov = document.getElementById('connect4-overlay');
      ov.style.display = 'flex';
      return;
    }

    const ov = document.createElement('div');
    ov.id = 'connect4-overlay';
    const stats = JSON.parse(localStorage.getItem('c4_stats') || '{"R":0,"Y":0,"D":0}');
    ov.innerHTML = `
      <div class="c4-panel">
        <button id="c4-close" class="bb-close" aria-label="Close">✕</button>
        <div class="c4-top">
          <div>
            <div class="c4-title">Connect 4</div>
            <div class="c4-status">Turn: <span id="c4-turn">Red</span></div>
          </div>
          <div class="c4-stats">Red: <span id="c4-rwins">${stats.R}</span> • Yellow: <span id="c4-ywins">${stats.Y}</span> • Draws: <span id="c4-draws">${stats.D}</span></div>
          <button id="c4-restart" class="bb-restart">Restart</button>
        </div>
        <div id="c4-board" class="c4-board" role="grid" aria-label="Connect 4 board"></div>
        <div id="c4-msg" class="bb-msg" style="margin-top:8px"></div>
      </div>
    `;

    document.body.appendChild(ov);
    document.body.classList.add('home-open');
    initConnect4(ov);
  }

  function initConnect4(ov){
    const boardEl = document.getElementById('c4-board');
    const turnEl = document.getElementById('c4-turn');
    const msgEl = document.getElementById('c4-msg');
    const rWinsEl = document.getElementById('c4-rwins');
    const yWinsEl = document.getElementById('c4-ywins');
    const drawsEl = document.getElementById('c4-draws');
    const closeBtn = document.getElementById('c4-close');
    const restartBtn = document.getElementById('c4-restart');

    const ROWS = 6; const COLS = 7;
    let state = Array.from({length: ROWS}, () => Array(COLS).fill(null));
    let current = 'R'; // R = Red, Y = Yellow
    let gameOver = false;

    function renderBoard(lastMove){
      boardEl.innerHTML = '';
      for (let r = 0; r < ROWS; r++){
        for (let c = 0; c < COLS; c++){
          const cell = document.createElement('button');
          cell.className = 'c4-cell';
          cell.dataset.row = r;
          cell.dataset.col = c;
          cell.setAttribute('aria-label', `cell ${r}-${c}`);
          // chip
          const chip = document.createElement('div');
          chip.className = 'c4-chip';
          if (state[r][c]) {
            chip.classList.add(state[r][c] === 'R' ? 'r' : 'y');
            // ensure chip appears in-place (drop effect for lastMove)
            chip.style.transform = 'translateY(0)';
          } else {
            chip.style.transform = 'translateY(-160%)';
          }
          cell.appendChild(chip);
          cell.onclick = () => handleColumnClick(c);
          boardEl.appendChild(cell);
        }
      }

      turnEl.textContent = current === 'R' ? 'Red' : 'Yellow';
      turnEl.style.color = current === 'R' ? '#FF5252' : '#FFC107';

      // If we have a recent move, animate its chip dropping
      if (lastMove) {
        const sel = boardEl.querySelector(`.c4-cell[data-row="${lastMove.r}"][data-col="${lastMove.c}"] .c4-chip`);
        if (sel) {
          // start from above (simulate drop) then settle
          sel.style.transform = 'translateY(-160%)';
          // force layout then animate
          requestAnimationFrame(()=> requestAnimationFrame(()=> sel.style.transform = 'translateY(0)'));
        }
      }
    }

    function handleColumnClick(c){
      if (gameOver) return;
      // find bottom-most empty row
      for (let r = ROWS - 1; r >= 0; r--) {
        if (!state[r][c]) {
          state[r][c] = current;
          renderBoard({r,c});
          const winLine = checkWinAt(r,c);
          if (winLine) { gameOver = true; msgEl.textContent = (current === 'R' ? 'Red' : 'Yellow') + ' Wins!'; highlightWin(winLine); updateStatsWin(current); return; }
          if (state.flat().every(v => v !== null)) { gameOver = true; msgEl.textContent = 'Draw'; updateStatsDraw(); return; }
          current = current === 'R' ? 'Y' : 'R';
          turnEl.textContent = current === 'R' ? 'Red' : 'Yellow';
          turnEl.style.color = current === 'R' ? '#FF5252' : '#FFC107';
          msgEl.textContent = '';
          return;
        }
      }
      // column full
    }

    function inBounds(r,c){ return r >= 0 && r < ROWS && c >= 0 && c < COLS; }

    function checkWinAt(r,c){
      const player = state[r][c]; if (!player) return null;
      const dirs = [[0,1],[1,0],[1,1],[1,-1]];
      for (const [dr,dc] of dirs){
        const line = [[r,c]];
        // forward
        let rr = r + dr, cc = c + dc;
        while (inBounds(rr,cc) && state[rr][cc] === player) { line.push([rr,cc]); rr += dr; cc += dc; }
        // backward
        rr = r - dr; cc = c - dc;
        while (inBounds(rr,cc) && state[rr][cc] === player) { line.unshift([rr,cc]); rr -= dr; cc -= dc; }
        if (line.length >= 4) return line;
      }
      return null;
    }

    function highlightWin(line){
      // Add win class and show banner
      line.forEach(([rr,cc], idx) => {
        const cell = boardEl.querySelector(`.c4-cell[data-row="${rr}"][data-col="${cc}"]`);
        if (cell) {
          cell.classList.add('win');
          const chip = cell.querySelector('.c4-chip'); if (chip) chip.style.transform = 'translateY(0)';
        }
      });

      let banner = ov.querySelector('.c4-win-banner');
      if (!banner) {
        banner = document.createElement('div'); banner.className = 'c4-win-banner show'; banner.textContent = (current === 'R' ? 'Red' : 'Yellow') + ' Wins!';
        ov.querySelector('.c4-panel').appendChild(banner);
      } else { banner.textContent = (current === 'R' ? 'Red' : 'Yellow') + ' Wins!'; banner.classList.remove('dismiss'); banner.classList.add('show'); }

      createConfetti();
      if (typeof showWinner === 'function') showWinner((current === 'R' ? 'Red' : 'Yellow') + ' (Connect 4)');

      setTimeout(()=>{ if (banner) { banner.classList.add('dismiss'); setTimeout(()=> banner.remove(), 420); } }, 2500);
    }

    function updateStatsWin(player){
      const stats = JSON.parse(localStorage.getItem('c4_stats') || '{"R":0,"Y":0,"D":0}');
      stats[player] = (stats[player]||0) + 1;
      localStorage.setItem('c4_stats', JSON.stringify(stats));
      rWinsEl.textContent = stats.R; yWinsEl.textContent = stats.Y;
    }

    function updateStatsDraw(){
      const stats = JSON.parse(localStorage.getItem('c4_stats') || '{"R":0,"Y":0,"D":0}');
      stats.D = (stats.D||0) + 1; localStorage.setItem('c4_stats', JSON.stringify(stats)); drawsEl.textContent = stats.D;
    }

    function restart(){
      state = Array.from({length: ROWS}, () => Array(COLS).fill(null));
      current = 'R'; gameOver = false; turnEl.textContent = 'Red'; turnEl.style.color = '#FF5252'; msgEl.textContent = '';
      const banner = ov.querySelector('.c4-win-banner'); if (banner) banner.remove();
      boardEl.querySelectorAll('.c4-cell').forEach(c => { c.classList.remove('win'); });
      renderBoard();
    }

    closeBtn.addEventListener('click', ()=>{ ov.remove(); document.body.classList.remove('home-open'); });
    restartBtn.addEventListener('click', ()=>{ restart(); });

    // initial render
    renderBoard();
  }

})();

// CHEAT: Rock Paper Scissors — type "frey" anywhere (not while typing in inputs) to play against a bot
(function(){
  const CHEAT = 'frey';
  let buf = '';

  document.addEventListener('keydown', (e) => {
    const el = document.activeElement;
    if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)) return;
    const key = (e.key || '').toLowerCase();
    if (!key || key.length !== 1) return;
    buf += key;
    if (buf.length > CHEAT.length) buf = buf.slice(-CHEAT.length);
    if (buf === CHEAT) {
      buf = '';
      openRPS();
    }
  });

  function openRPS(){
    if (document.getElementById('rps-overlay')) {
      const ov = document.getElementById('rps-overlay');
      ov.style.display = 'flex';
      return;
    }

    const ov = document.createElement('div');
    ov.id = 'rps-overlay';
    const stats = JSON.parse(localStorage.getItem('rps_stats') || '{"W":0,"L":0,"D":0}');
    ov.innerHTML = `
      <div class="rps-panel">
        <button id="rps-close" class="bb-close" aria-label="Close">✕</button>
        <div class="rps-top">
          <div>
            <div class="rps-title">Rock Paper Scissors</div>
            <div class="rps-status">Choose your move!</div>
          </div>
          <div class="rps-stats">Wins: <span id="rps-wins">${stats.W}</span> • Losses: <span id="rps-losses">${stats.L}</span> • Draws: <span id="rps-draws">${stats.D}</span></div>
          <button id="rps-restart" class="bb-restart">New Game</button>
        </div>
        <div class="rps-choices">
          <button class="rps-choice" data-choice="rock">🪨 Rock</button>
          <button class="rps-choice" data-choice="paper">📄 Paper</button>
          <button class="rps-choice" data-choice="scissors">✂️ Scissors</button>
        </div>
        <div class="rps-display">
          <div class="rps-player">
            <div class="rps-label">You</div>
            <div id="rps-player-choice" class="rps-choice-display">-</div>
          </div>
          <div class="rps-vs">VS</div>
          <div class="rps-bot">
            <div class="rps-label">Bot</div>
            <div id="rps-bot-choice" class="rps-choice-display">-</div>
          </div>
        </div>
        <div id="rps-result" class="rps-result"></div>
      </div>`;

    document.body.appendChild(ov);
    document.body.classList.add('home-open'); // lock scroll
    initRPS(ov);
  }

  function initRPS(ov){
    const choices = document.querySelectorAll('.rps-choice');
    const playerChoiceEl = document.getElementById('rps-player-choice');
    const botChoiceEl = document.getElementById('rps-bot-choice');
    const resultEl = document.getElementById('rps-result');
    const winsEl = document.getElementById('rps-wins');
    const lossesEl = document.getElementById('rps-losses');
    const drawsEl = document.getElementById('rps-draws');
    const closeBtn = document.getElementById('rps-close');
    const restartBtn = document.getElementById('rps-restart');

    let gameActive = true;

    const choiceEmojis = { rock: '🪨', paper: '📄', scissors: '✂️' };
    const choiceNames = { rock: 'Rock', paper: 'Paper', scissors: 'Scissors' };

    function getBotChoice(){
      const choices = ['rock', 'paper', 'scissors'];
      return choices[Math.floor(Math.random() * choices.length)];
    }

    function determineWinner(player, bot){
      if (player === bot) return 'draw';
      if ((player === 'rock' && bot === 'scissors') ||
          (player === 'paper' && bot === 'rock') ||
          (player === 'scissors' && bot === 'paper')) {
        return 'win';
      }
      return 'lose';
    }

    function play(choice){
      if (!gameActive) return;
      gameActive = false;

      const botChoice = getBotChoice();
      playerChoiceEl.textContent = choiceEmojis[choice];
      botChoiceEl.textContent = choiceEmojis[botChoice];

      const result = determineWinner(choice, botChoice);
      let message = '';
      if (result === 'win') {
        message = `You win! ${choiceNames[choice]} beats ${choiceNames[botChoice]}`;
        updateStats('W');
        createConfetti();
        if (typeof showWinner === 'function') showWinner('You (RPS)');
      } else if (result === 'lose') {
        message = `You lose! ${choiceNames[botChoice]} beats ${choiceNames[choice]}`;
        updateStats('L');
      } else {
        message = `Draw! Both chose ${choiceNames[choice]}`;
        updateStats('D');
      }
      resultEl.textContent = message;
    }

    function updateStats(outcome){
      const stats = JSON.parse(localStorage.getItem('rps_stats') || '{"W":0,"L":0,"D":0}');
      stats[outcome] = (stats[outcome] || 0) + 1;
      localStorage.setItem('rps_stats', JSON.stringify(stats));
      winsEl.textContent = stats.W;
      lossesEl.textContent = stats.L;
      drawsEl.textContent = stats.D;
    }

    function reset(){
      gameActive = true;
      playerChoiceEl.textContent = '-';
      botChoiceEl.textContent = '-';
      resultEl.textContent = '';
    }

    choices.forEach(btn => {
      btn.addEventListener('click', () => play(btn.dataset.choice));
    });

    closeBtn.addEventListener('click', () => {
      ov.remove();
      document.body.classList.remove('home-open');
    });
    restartBtn.addEventListener('click', reset);

    reset();
  }

})();

// CHEAT: Ping Pong — type "pingpong" anywhere (not while typing in inputs) to play 2-player
(function(){
  const CHEAT = 'pingpong';
  let buf = '';

  document.addEventListener('keydown', (e) => {
    const el = document.activeElement;
    if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)) return;
    const key = (e.key || '').toLowerCase();
    if (!key || key.length !== 1) return;
    buf += key;
    if (buf.length > CHEAT.length) buf = buf.slice(-CHEAT.length);
    if (buf === CHEAT) {
      buf = '';
      openPingPong();
    }
  });

  function openPingPong(){
    if (document.getElementById('pingpong-overlay')) {
      const ov = document.getElementById('pingpong-overlay');
      ov.style.display = 'flex';
      return;
    }

    const ov = document.createElement('div');
    ov.id = 'pingpong-overlay';
    const stats = JSON.parse(localStorage.getItem('pp_stats') || '{"P1":0,"P2":0}');
    ov.innerHTML = `
      <div class="pp-panel">
        <button id="pp-close" class="bb-close" aria-label="Close">✕</button>
        <div class="pp-top">
          <div>
            <div class="pp-title">Ping Pong</div>
            <div class="pp-status">First to 5 points wins!</div>
          </div>
          <div class="pp-stats">P1: <span id="pp-p1wins">${stats.P1}</span> • P2: <span id="pp-p2wins">${stats.P2}</span></div>
          <button id="pp-restart" class="bb-restart">New Game</button>
        </div>
        <div class="pp-controls">
          <div class="pp-control-info">
            <div><strong>P1:</strong> W/S keys</div>
            <div><strong>P2:</strong> ↑/↓ arrows</div>
          </div>
          <div class="pp-speed-info">
            <div>Speed: <span id="pp-speed-display">1.0x</span></div>
          </div>
        </div>
        <canvas id="pp-canvas" width="600" height="300"></canvas>
        <div class="pp-score">
          <div class="pp-player-score" id="pp-score-p1">0</div>
          <div class="pp-player-score" id="pp-score-p2">0</div>
        </div>
        <div id="pp-msg" class="pp-msg"></div>
      </div>`;

    document.body.appendChild(ov);
    document.body.classList.add('home-open');
    initPingPong(ov);
  }

  function initPingPong(ov){
    const canvas = document.getElementById('pp-canvas');
    const ctx = canvas.getContext('2d');
    const scoreP1El = document.getElementById('pp-score-p1');
    const scoreP2El = document.getElementById('pp-score-p2');
    const msgEl = document.getElementById('pp-msg');
    const p1WinsEl = document.getElementById('pp-p1wins');
    const p2WinsEl = document.getElementById('pp-p2wins');
    const speedDisplayEl = document.getElementById('pp-speed-display');
    const closeBtn = document.getElementById('pp-close');
    const restartBtn = document.getElementById('pp-restart');

    // Game state
    let gameRunning = true;
    let scoreP1 = 0;
    let scoreP2 = 0;
    const WINNING_SCORE = 5;

    // Speed progression
    const INITIAL_SPEED = 4;
    const SPEED_INCREMENT = 0.3;
    const MAX_SPEED = 12;
    let currentSpeed = INITIAL_SPEED;

    // Ball
    let ball = {
      x: canvas.width / 2,
      y: canvas.height / 2,
      dx: INITIAL_SPEED,
      dy: 2,
      radius: 8
    };

    // Paddles
    const paddleWidth = 12;
    const paddleHeight = 80;
    let paddle1 = {
      x: 20,
      y: canvas.height / 2 - paddleHeight / 2,
      dy: 0,
      score: 0
    };
    let paddle2 = {
      x: canvas.width - 20 - paddleWidth,
      y: canvas.height / 2 - paddleHeight / 2,
      dy: 0,
      score: 0
    };

    // Input handling
    const keys = {};
    document.addEventListener('keydown', (e) => {
      keys[e.key] = true;
    });
    document.addEventListener('keyup', (e) => {
      keys[e.key] = false;
    });

    function update(){
      if (!gameRunning) return;

      // Update paddle positions
      if (keys['w'] || keys['W']) paddle1.dy = -6;
      else if (keys['s'] || keys['S']) paddle1.dy = 6;
      else paddle1.dy = 0;

      if (keys['ArrowUp']) paddle2.dy = -6;
      else if (keys['ArrowDown']) paddle2.dy = 6;
      else paddle2.dy = 0;

      paddle1.y += paddle1.dy;
      paddle2.y += paddle2.dy;

      // Keep paddles in bounds
      paddle1.y = Math.max(0, Math.min(canvas.height - paddleHeight, paddle1.y));
      paddle2.y = Math.max(0, Math.min(canvas.height - paddleHeight, paddle2.y));

      // Update ball
      ball.x += ball.dx;
      ball.y += ball.dy;

      // Ball collision with top/bottom
      if (ball.y - ball.radius <= 0 || ball.y + ball.radius >= canvas.height) {
        ball.dy = -ball.dy;
      }

      // Ball collision with paddles
      if (ball.x - ball.radius <= paddle1.x + paddleWidth &&
          ball.y >= paddle1.y && ball.y <= paddle1.y + paddleHeight &&
          ball.dx < 0) {
        ball.dx = -ball.dx;
        // Add some randomness to the bounce
        ball.dy += (Math.random() - 0.5) * 2;
        // Increase speed
        increaseSpeed();
      }

      if (ball.x + ball.radius >= paddle2.x &&
          ball.y >= paddle2.y && ball.y <= paddle2.y + paddleHeight &&
          ball.dx > 0) {
        ball.dx = -ball.dx;
        // Add some randomness to the bounce
        ball.dy += (Math.random() - 0.5) * 2;
        // Increase speed
        increaseSpeed();
      }

      // Score points
      if (ball.x < 0) {
        scoreP2++;
        scoreP2El.textContent = scoreP2;
        resetBall();
        checkWinner();
      } else if (ball.x > canvas.width) {
        scoreP1++;
        scoreP1El.textContent = scoreP1;
        resetBall();
        checkWinner();
      }

      // Keep ball speed reasonable
      ball.dx = Math.max(-MAX_SPEED, Math.min(MAX_SPEED, ball.dx));
      ball.dy = Math.max(-MAX_SPEED, Math.min(MAX_SPEED, ball.dy));
    }

    function increaseSpeed(){
      currentSpeed = Math.min(MAX_SPEED, currentSpeed + SPEED_INCREMENT);
      // Adjust ball velocity to maintain direction but increase magnitude
      const currentMagnitude = Math.sqrt(ball.dx * ball.dx + ball.dy * ball.dy);
      if (currentMagnitude > 0) {
        const speedRatio = currentSpeed / (currentMagnitude / Math.sqrt(2)); // Normalize to initial speed ratio
        ball.dx *= speedRatio;
        ball.dy *= speedRatio;
      }
      // Update speed display
      const speedMultiplier = (currentSpeed / INITIAL_SPEED).toFixed(1);
      speedDisplayEl.textContent = speedMultiplier + 'x';
    }

    function resetBall(){
      ball.x = canvas.width / 2;
      ball.y = canvas.height / 2;
      currentSpeed = INITIAL_SPEED;
      ball.dx = (Math.random() > 0.5 ? 1 : -1) * INITIAL_SPEED;
      ball.dy = (Math.random() - 0.5) * 2;
      // Reset speed display
      speedDisplayEl.textContent = '1.0x';
    }

    function checkWinner(){
      if (scoreP1 >= WINNING_SCORE) {
        gameRunning = false;
        msgEl.textContent = 'Player 1 Wins!';
        updateStats('P1');
        createConfetti();
        if (typeof showWinner === 'function') showWinner('Player 1 (Ping Pong)');
      } else if (scoreP2 >= WINNING_SCORE) {
        gameRunning = false;
        msgEl.textContent = 'Player 2 Wins!';
        updateStats('P2');
        createConfetti();
        if (typeof showWinner === 'function') showWinner('Player 2 (Ping Pong)');
      }
    }

    function draw(){
      // Clear canvas
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Draw center line
      ctx.strokeStyle = '#fff';
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.moveTo(canvas.width / 2, 0);
      ctx.lineTo(canvas.width / 2, canvas.height);
      ctx.stroke();
      ctx.setLineDash([]);

      // Draw paddles
      ctx.fillStyle = '#fff';
      ctx.fillRect(paddle1.x, paddle1.y, paddleWidth, paddleHeight);
      ctx.fillRect(paddle2.x, paddle2.y, paddleWidth, paddleHeight);

      // Draw ball
      ctx.beginPath();
      ctx.arc(ball.x, ball.y, ball.radius, 0, Math.PI * 2);
      ctx.fill();
    }

    function gameLoop(){
      update();
      draw();
      if (gameRunning) {
        requestAnimationFrame(gameLoop);
      }
    }

    function updateStats(winner){
      const stats = JSON.parse(localStorage.getItem('pp_stats') || '{"P1":0,"P2":0}');
      stats[winner] = (stats[winner] || 0) + 1;
      localStorage.setItem('pp_stats', JSON.stringify(stats));
      p1WinsEl.textContent = stats.P1;
      p2WinsEl.textContent = stats.P2;
    }

    function reset(){
      scoreP1 = 0;
      scoreP2 = 0;
      scoreP1El.textContent = '0';
      scoreP2El.textContent = '0';
      msgEl.textContent = '';
      gameRunning = true;
      resetBall();
      gameLoop();
    }

    closeBtn.addEventListener('click', () => {
      ov.remove();
      document.body.classList.remove('home-open');
    });
    restartBtn.addEventListener('click', reset);

    reset();
  }

})();

// CHEAT: Micayabas Image — type "micayabas" anywhere (not while typing in inputs) to view the image
(function(){
  const CHEAT = 'micayabas';
  let buf = '';

  document.addEventListener('keydown', (e) => {
    const el = document.activeElement;
    if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)) return;
    const key = (e.key || '').toLowerCase();
    if (!key || key.length !== 1) return;
    buf += key;
    if (buf.length > CHEAT.length) buf = buf.slice(-CHEAT.length);
    if (buf === CHEAT) {
      buf = '';
      openMicayabasImage();
    }
  });

  function openMicayabasImage(){
    if (document.getElementById('micayabas-overlay')) {
      const ov = document.getElementById('micayabas-overlay');
      ov.style.display = 'flex';
      return;
    }

    const ov = document.createElement('div');
    ov.id = 'micayabas-overlay';
    ov.innerHTML = `
      <div class="micayabas-panel">
        <button id="micayabas-close" class="bb-close" aria-label="Close">✕</button>
        <div class="micayabas-content">
          <h2 class="micayabas-title">Micayabas</h2>
          <div class="micayabas-image-container">
            <img src="micayabas.png" alt="Micayabas" class="micayabas-image" onerror="this.style.display='none'; this.nextElementSibling.style.display='block';" />
            <div class="micayabas-error" style="display: none;">Image not found: micayabas.png</div>
          </div>
        </div>
      </div>`;

    document.body.appendChild(ov);
    document.body.classList.add('home-open');

    // Add event listener for close button
    document.getElementById('micayabas-close').addEventListener('click', () => {
      ov.remove();
      document.body.classList.remove('home-open');
    });
  }

})();

// CHEAT: Labitad Image — type "labitad" anywhere (not while typing in inputs) to view the image
(function(){
  const CHEAT = 'labitad';
  let buf = '';

  document.addEventListener('keydown', (e) => {
    const el = document.activeElement;
    if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)) return;
    const key = (e.key || '').toLowerCase();
    if (!key || key.length !== 1) return;
    buf += key;
    if (buf.length > CHEAT.length) buf = buf.slice(-CHEAT.length);
    if (buf === CHEAT) {
      buf = '';
      openLabitadImage();
    }
  });

  function openLabitadImage(){
    if (document.getElementById('labitad-overlay')) {
      const ov = document.getElementById('labitad-overlay');
      ov.style.display = 'flex';
      return;
    }

    const ov = document.createElement('div');
    ov.id = 'labitad-overlay';
    ov.innerHTML = `
      <div class="labitad-panel">
        <button id="labitad-close" class="bb-close" aria-label="Close">✕</button>
        <div class="labitad-content">
          <h2 class="labitad-title">Labitad</h2>
          <div class="labitad-image-container">
            <img src="labitad.png" alt="Labitad" class="labitad-image" onerror="this.style.display='none'; this.nextElementSibling.style.display='block';" />
            <div class="labitad-error" style="display: none;">Image not found: labitad.png</div>
          </div>
        </div>
      </div>`;

    document.body.appendChild(ov);
    document.body.classList.add('home-open');

    // Add event listener for close button
    document.getElementById('labitad-close').addEventListener('click', () => {
      ov.remove();
      document.body.classList.remove('home-open');
    });
  }

})();

// CHEAT: Concon Image — type "concon" anywhere (not while typing in inputs) to view the image
(function(){
  const CHEAT = 'concon';
  let buf = '';

  document.addEventListener('keydown', (e) => {
    const el = document.activeElement;
    if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)) return;
    const key = (e.key || '').toLowerCase();
    if (!key || key.length !== 1) return;
    buf += key;
    if (buf.length > CHEAT.length) buf = buf.slice(-CHEAT.length);
    if (buf === CHEAT) {
      buf = '';
      openConconImage();
    }
  });

  function openConconImage(){
    if (document.getElementById('concon-overlay')) {
      const ov = document.getElementById('concon-overlay');
      ov.style.display = 'flex';
      return;
    }

    const ov = document.createElement('div');
    ov.id = 'concon-overlay';
    ov.innerHTML = `
      <div class="concon-panel">
        <button id="concon-close" class="bb-close" aria-label="Close">✕</button>
        <div class="concon-content">
          <h2 class="concon-title">Concon</h2>
          <div class="concon-image-container">
            <img src="concon.png" alt="Concon" class="concon-image" onerror="this.style.display='none'; this.nextElementSibling.style.display='block';" />
            <div class="concon-error" style="display: none;">Image not found: concon.png</div>
          </div>
        </div>
      </div>`;

    document.body.appendChild(ov);
    document.body.classList.add('home-open');

    // Add event listener for close button
    document.getElementById('concon-close').addEventListener('click', () => {
      ov.remove();
      document.body.classList.remove('home-open');
    });
  }

})();

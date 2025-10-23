// Basic spin-the-wheel implementation with add/remove names and localStorage

const canvas = document.getElementById('wheel');
const ctx = canvas.getContext('2d');
const spinBtn = document.getElementById('spin-button');
const randomizeBtn = document.getElementById('randomize-button');
const clearBtn = document.getElementById('clear-button');
const addBtn = document.getElementById('add-button');
const nameInput = document.getElementById('name-input');
const namesListEl = document.getElementById('names-list');
const resultNameEl = document.getElementById('result-name');
const samples = document.querySelectorAll('.sample');

const timeModeEl = document.getElementById('time-mode');
const timeStartBtn = document.getElementById('time-start');
const countdownDisplay = document.getElementById('countdown-display');
const timePickedEl = document.getElementById('time-picked');

const paletteNote = document.getElementById('palette-note');

const camModeEl = document.getElementById('cam-mode');
const camVideo = document.getElementById('cam-video');
const camStartBtn = document.getElementById('cam-start');
const camZoomBtn = document.getElementById('cam-zoom');
const camStopBtn = document.getElementById('cam-stop');
const camFocus = document.getElementById('cam-focus');

const STORAGE_KEY = 'wheelNames_v1';
let names = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
if (!Array.isArray(names)) names = [];

let rotation = 0; // radians
let spinning = false;
let angularVelocity = 0;

const MODES = {
    WHEEL: 'wheel',
    TIME: 'time',
    PALETTE: 'palette',
    CAMERA: 'camera'
};

let currentMode = null;
let shakeTimer = 3; // default shake time in seconds

// Add new DOM element references
const homeScreen = document.getElementById('home-screen');
const modeContainer = document.querySelector('.mode-container');
const timeShakeInput = document.getElementById('shake-duration');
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
  nameInput.value = '';
  nameInput.focus();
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

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    const anglePerSegment = (2 * Math.PI) / names.length;
    
    for(let i = 0; i < names.length; i++) {
        // Draw segment
        ctx.beginPath();
        ctx.moveTo(canvas.width/2, canvas.height/2);
        ctx.arc(
            canvas.width/2, 
            canvas.height/2,
            canvas.width/2 - 10,
            i * anglePerSegment + rotation,
            (i + 1) * anglePerSegment + rotation
        );
        ctx.fillStyle = colors[i % colors.length];
        ctx.fill();
        ctx.stroke();
        
        // Draw text
        ctx.save();
        ctx.translate(canvas.width/2, canvas.height/2);
        ctx.rotate(i * anglePerSegment + anglePerSegment/2 + rotation);
        ctx.textAlign = "right";
        ctx.fillStyle = "#FFFFFF";
        ctx.font = "bold 16px Arial";
        ctx.strokeStyle = 'rgba(0,0,0,0.5)';
        ctx.lineWidth = 3;
        ctx.strokeText(names[i], canvas.width/2 - 20, 6);
        ctx.fillText(names[i], canvas.width/2 - 20, 6);
        ctx.restore();
    }
}

function getSelectedIndex(){
  if (names.length === 0) return -1;
  const slice = (Math.PI * 2) / names.length;
  const normalized = ( ( -rotation + (Math.PI*2) ) % (Math.PI*2) );
  let index = Math.floor(normalized / slice);
  index = (names.length - index) % names.length;
  return index;
}

function animate(){
  if (!spinning) return;
  rotation += angularVelocity;
  angularVelocity *= 0.995;
  if (Math.abs(angularVelocity) < 0.00025) {
    spinning = false;
    angularVelocity = 0;
    const idx = getSelectedIndex();
    if (idx >= 0 && names[idx]) {
      resultNameEl.textContent = names[idx];
      if (currentMode === 'palette') resultNameEl.textContent = names[idx] || 'color';
    } else {
      resultNameEl.textContent = '—';
    }
    const slice = (Math.PI*2) / Math.max(1, names.length);
    const targetAngle = -( (idx * slice) + slice/2 );
    const twoPi = Math.PI*2;
    const current = rotation % twoPi;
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

spinBtn.addEventListener('click', ()=>{
  if (spinning || names.length === 0) return;
  const spins = Math.random() * 3 + 4;
  angularVelocity = (spins * Math.PI * 2) / 100;
  angularVelocity += (Math.random() - 0.5) * 0.02;
  spinning = true;
  requestAnimationFrame(animate);
});

randomizeBtn.addEventListener('click', ()=>{
  for (let i = names.length - 1; i > 0; i--){
    const j = Math.floor(Math.random()*(i+1));
    [names[i], names[j]] = [names[j], names[i]];
  }
  save(); renderNames(); drawWheel();
});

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

    // Set background based on mode
    switch(mode) {
        case 'wheel':
            document.body.style.backgroundImage = "url('wheel-of-names.png')";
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
    if (mode === 'home') {
        homeScreen.style.display = 'flex';
        container.style.display = 'none';
    } else {
        homeScreen.style.display = 'none';
        container.style.display = 'block';
        
        // Hide all mode containers first
        modeContainers.forEach(cont => cont.style.display = 'none');
        
        // Show selected mode container
        const selectedContainer = document.getElementById(`${mode}-container`);
        if (selectedContainer) {
            selectedContainer.style.display = 'block';
        }
    }
}

// Add event listeners for mode buttons
document.querySelectorAll('.mode-button').forEach(button => {
    button.addEventListener('click', (e) => {
        const mode = e.target.dataset.mode;
        switchMode(mode);
    });
});

// Back button functionality
document.getElementById('back-button').addEventListener('click', () => {
    switchMode('home');
});

// Initialize with home screen
window.addEventListener('DOMContentLoaded', () => {
    switchMode('home');
});

// --- Time pick behavior ---
async function doCountdownAndPick() {
  if (names.length === 0) { 
    alert('Add names first.'); 
    return; 
  }

  timeStartBtn.disabled = true;
  const mailbox = document.createElement('div');
  mailbox.className = 'mailbox';
  timeModeEl.insertBefore(mailbox, timeStartBtn);

  // Shake animation
  mailbox.classList.add('shake');
  await new Promise(r => setTimeout(r, 3000));
  mailbox.classList.remove('shake');

  // Pick random name
  const idx = Math.floor(Math.random() * names.length);
  timePickedEl.textContent = names[idx];
  timeStartBtn.disabled = false;

  // Letter animation
  const letter = document.createElement('div');
  letter.className = 'letter';
  letter.textContent = names[idx][0].toUpperCase();
  mailbox.appendChild(letter);
}

timeStartBtn.addEventListener('click', doCountdownAndPick);

// --- Camera behavior (simple zoom-to-random-area to simulate choosing a person) ---
async function startCamera(){
  try {
    camStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: false });
    camVideo.srcObject = camStream;
    camZoomBtn.disabled = false;
  } catch (err) {
    alert('Camera access denied or unavailable.');
  }
}

function stopCamera(){
  if (camStream) {
    camStream.getTracks().forEach(t => t.stop());
    camStream = null;
    camVideo.srcObject = null;
  }
}

camStartBtn.addEventListener('click', startCamera);
camStopBtn.addEventListener('click', stopCamera);

let currentZoom = 1;
function setZoom(zoomLevel){
  if (camStream && camStream.getVideoTracks().length > 0) {
    const track = camStream.getVideoTracks()[0];
    const capabilities = track.getCapabilities();
    if (capabilities.zoom) {
      const zoom = Math.min(capabilities.zoom.max, Math.max(capabilities.zoom.min, zoomLevel));
      track.applyConstraints({ advanced: [{ zoom }] });
      currentZoom = zoom;
    }
  }
}

camZoomBtn.addEventListener('click', ()=>{
  const nextZoom = currentZoom === 1 ? 3 : 1;
  setZoom(nextZoom);
});

// initial setup
setModeBackground('home');
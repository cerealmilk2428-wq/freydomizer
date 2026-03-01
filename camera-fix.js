// Camera face detection fix - runs after script.js loads
// This patches pickRandomFromCamera with proper face-api.js integration

// Initialize face-api.js models
let faceApiReady = false;
let faceApiFallback = false; // when true, models unavailable and grid fallback will be used
async function initFaceApi(){
  if (faceApiReady) return true;
  if (!window.faceapi) {
    console.warn('faceapi not found on window');
    return false;
  }
  try {
    // Try local models folder first (recommended for offline/local testing)
    const LOCAL_URL = './models';
    try {
      await Promise.all([
        window.faceapi.nets.tinyFaceDetector.loadFromUri(LOCAL_URL),
        window.faceapi.nets.ssdMobilenetv1.loadFromUri(LOCAL_URL).catch(() => {}),
      ]);
      console.log('Face-API models loaded from local ./models');
      faceApiReady = true;
      faceApiFallback = false;
    } catch (localErr) {
      console.warn('Local models not found, trying remote host');
      const REMOTE_URL = 'https://justadudewhohacks.github.io/face-api.js/models';
      await Promise.all([
        window.faceapi.nets.tinyFaceDetector.loadFromUri(REMOTE_URL),
        window.faceapi.nets.ssdMobilenetv1.loadFromUri(REMOTE_URL).catch(() => {}),
      ]);
      console.log('Face-API models loaded successfully from', REMOTE_URL);
      faceApiReady = true;
      faceApiFallback = false;
    }

    // Enable capture button if it exists
    const btn = document.getElementById('camera-capture') || document.getElementById('cam-capture');
    if (btn) btn.disabled = false;
    // Update status element
    const status = document.getElementById('camera-model-status');
    if (status) status.textContent = 'Face models ready';
    return true;
  } catch (e) {
    console.warn('Face-API models failed to load from both local and remote:', e);
    faceApiReady = false;
    faceApiFallback = true;
    // Enable capture but indicate fallback
    const btn = document.getElementById('camera-capture') || document.getElementById('cam-capture');
    if (btn) {
      btn.disabled = false;
      btn.title = 'Face models unavailable — using grid fallback';
    }
    const status = document.getElementById('camera-model-status');
    if (status) status.textContent = 'Models unavailable — using grid fallback';
    return false;
  }
}

// Initialize on page load
window.addEventListener('DOMContentLoaded', async () => {
  // Disable capture until we attempted to load models
  const btn = document.getElementById('camera-capture') || document.getElementById('cam-capture');
  if (btn) btn.disabled = true;
  const status = document.getElementById('camera-model-status');
  if (status) status.textContent = 'Loading face models...';
  const ok = await initFaceApi();
  if (!ok) {
    console.warn('Face API models did not load. If you are running from file://, start a local HTTP server or download models into ./models.');
    if (status) status.textContent = 'Models unavailable — using grid fallback';
  }
});

// Override the pickRandomFromCamera function with a corrected version
window.pickRandomFromCameraFixed = async function(){
  const camVideo = document.getElementById('camera-video') || document.getElementById('cam-video');
  const camOverlay = document.getElementById('camera-overlay');
  const camCountdownInput = document.getElementById('camera-countdown');

  if (!camVideo || !camVideo.srcObject) return alert('Start the camera first.');

  // Attempt to ensure face API is ready, but do not block — allow grid fallback
  if (!faceApiReady) {
    await initFaceApi().catch(() => {});
  }

  const countdown = Math.max(0, parseInt(camCountdownInput && camCountdownInput.value) || 0);
  if (countdown > 0) {
    if (typeof runCameraCountdown === 'function') await runCameraCountdown(countdown);
    else await new Promise(r => setTimeout(r, countdown * 1000));
  }

  // Show loading state
  if (camOverlay && typeof resizeCameraOverlay === 'function') {
    try { resizeCameraOverlay(); } catch (e) {}
    const ctx = camOverlay.getContext('2d');
    if (ctx) {
      const dpr = window.devicePixelRatio || 1;
      const oW = camOverlay.width / dpr;
      const oH = camOverlay.height / dpr;
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      ctx.fillRect(0, 0, oW, oH);
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 20px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('Detecting faces...', oW / 2, oH / 2);
    }
  }

  // Capture video frame at displayed dimensions
  const videoRect = camVideo.getBoundingClientRect();
  const displayWidth = videoRect.width;
  const displayHeight = videoRect.height;
  const intrinsicWidth = camVideo.videoWidth || displayWidth;
  const intrinsicHeight = camVideo.videoHeight || displayHeight;

  // Use displayed dimensions for canvas to match what user sees
  const c = document.createElement('canvas');
  c.width = displayWidth;
  c.height = displayHeight;
  const cx = c.getContext('2d');

  // Handle mirroring by checking the element transform
  const mirrored = (camVideo.style && camVideo.style.transform && camVideo.style.transform.indexOf('scaleX(-1)') !== -1);
  if (mirrored) {
    cx.scale(-1, 1);
    cx.drawImage(camVideo, -displayWidth, 0, displayWidth, displayHeight);
  } else {
    cx.drawImage(camVideo, 0, 0, displayWidth, displayHeight);
  }

  // Use displayed dimensions for all calculations
  const vw = displayWidth;
  const vh = displayHeight;

  // Detect faces: try multiple attempts, fall back to grid if none found
  let faces = [];
  const captureBtn = document.getElementById('camera-capture') || document.getElementById('cam-capture');
  if (captureBtn) captureBtn.disabled = true;

  if (window.faceapi && faceApiReady) {
    try {
      const MAX_ATTEMPTS = 3;
      for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
        // Try TinyFaceDetector first (faster)
        let detections = await window.faceapi.detectAllFaces(c, new window.faceapi.TinyFaceDetectorOptions({
          inputSize: 512,
          scoreThreshold: 0.5
        }));

        // If no faces found with TinyFaceDetector, try SSD MobileNet (more accurate but slower)
        if (!detections || detections.length === 0) {
          try {
            detections = await window.faceapi.detectAllFaces(c, new window.faceapi.SsdMobilenetv1Options({
              minConfidence: 0.5
            }));
            console.log(`SSD MobileNet detection attempt ${attempt}`);
          } catch (ssdError) {
            console.warn('SSD MobileNet detection failed:', ssdError);
          }
        }

        if (detections && detections.length > 0) {
          faces = detections.map(d => ({ x: d.box.x, y: d.box.y, width: d.box.width, height: d.box.height }));
          console.log(`Detected ${faces.length} faces (attempt ${attempt})`);
          break;
        }
        console.log(`No faces detected (attempt ${attempt}/${MAX_ATTEMPTS})`);
        if (attempt < MAX_ATTEMPTS) await new Promise(r => setTimeout(r, 300));
      }
      if (faces.length === 0) {
        console.warn('No faces detected after multiple attempts, falling back to grid selection');
      }
    } catch (e) {
      console.error('Face detection error:', e);
      alert('Face detection failed. Please try again.');
      if (captureBtn) captureBtn.disabled = false;
      return;
    }
  } else {
    alert('Face models unavailable — cannot detect faces. Please load models to enable face picks.');
    if (captureBtn) captureBtn.disabled = false;
    return;
  }

  // Scale to overlay
  const scaleX = videoRect.width / vw;
  const scaleY = videoRect.height / vh;
  const ctx = camOverlay ? camOverlay.getContext('2d') : null;

  if (ctx) {
    const dpr = window.devicePixelRatio || 1;
    const oW = camOverlay.width / dpr;
    const oH = camOverlay.height / dpr;
    ctx.clearRect(0, 0, oW, oH);
  }

  if (faces && faces.length > 0) {
    // Draw boxes around all faces
    if (ctx) {
      ctx.strokeStyle = '#00ff9d';
      ctx.lineWidth = 3;
      faces.forEach(f => {
        ctx.strokeRect(f.x * scaleX, f.y * scaleY, f.width * scaleX, f.height * scaleY);
      });

      // Auto-zoom to a picked face (prefer a person instead of grid fallback)
      const pick = faces[Math.floor(Math.random() * faces.length)];

      // Compute display-space metrics
      const faceCenterX_display = (pick.x + pick.width / 2) / vw * videoRect.width;
      const faceCenterY_display = (pick.y + pick.height / 2) / vh * videoRect.height;
      const faceWidth_display = pick.width * (videoRect.width / vw);
      const faceHeight_display = pick.height * (videoRect.height / vh);
      const targetSize = Math.min(videoRect.width, videoRect.height) * 0.65;
      const maxFaceDisplay = Math.max(faceWidth_display, faceHeight_display);
      let zscale = Math.min(20, targetSize / Math.max(1, maxFaceDisplay));
      zscale = Math.max(1, zscale);

      const mirroredNow = (camVideo.style && camVideo.style.transform && camVideo.style.transform.indexOf('scaleX(-1)') !== -1);
      const zscaleXSign = mirroredNow ? -1 : 1;
      const zscaleXTotal = zscale * zscaleXSign;

      const prevTransition = camVideo.style.transition || '';
      const prevTransformOrigin = camVideo.style.transformOrigin || '';
      const prevTransform = camVideo.style.transform || '';
      camVideo.style.transformOrigin = '0 0';
      camVideo.style.transition = 'transform 450ms cubic-bezier(.2,.9,.2,1)';

      const tx = (videoRect.width) / (2 * zscaleXTotal) - faceCenterX_display;
      const ty = (videoRect.height) / (2 * zscale) - faceCenterY_display;
      camVideo.style.transform = `translate(${tx}px, ${ty}px) scale(${zscaleXTotal}, ${zscale})`;

      if (camOverlay) camOverlay.style.opacity = '0';
      await new Promise(r => setTimeout(r, 500));

      // Crop a region centered on the face from the captured video frame (video pixel coords)
      const desiredCropW_video = Math.min(vw, Math.floor((targetSize / videoRect.width) * vw));
      const desiredCropH_video = Math.min(vh, Math.floor((targetSize / videoRect.height) * vh));
      const cx_video = Math.floor(pick.x + pick.width / 2);
      const cy_video = Math.floor(pick.y + pick.height / 2);
      let sx2 = Math.max(0, cx_video - Math.floor(desiredCropW_video / 2));
      let sy2 = Math.max(0, cy_video - Math.floor(desiredCropH_video / 2));
      sx2 = Math.min(sx2, vw - desiredCropW_video);
      sy2 = Math.min(sy2, vh - desiredCropH_video);
      const sw2 = Math.max(1, Math.floor(desiredCropW_video));
      const sh2 = Math.max(1, Math.floor(desiredCropH_video));

      const cropCanvas2 = document.createElement('canvas');
      cropCanvas2.width = sw2;
      cropCanvas2.height = sh2;
      const cropCtx2 = cropCanvas2.getContext('2d');
      cropCtx2.drawImage(c, sx2, sy2, sw2, sh2, 0, 0, sw2, sh2);

      if (typeof showCameraSnapshot === 'function') showCameraSnapshot(cropCanvas2.toDataURL('image/png'));
      if (typeof showWinner === 'function') showWinner('Camera Pick');

      setTimeout(() => {
        camVideo.style.transition = prevTransition;
        camVideo.style.transform = prevTransform;
        camVideo.style.transformOrigin = prevTransformOrigin;
        if (camOverlay) { camOverlay.style.opacity = '1'; const ctx2 = camOverlay.getContext('2d'); if (ctx2) ctx2.clearRect(0,0,camOverlay.width,camOverlay.height);}
        const captureBtnNow = document.getElementById('camera-capture') || document.getElementById('cam-capture');
        if (captureBtnNow) captureBtnNow.disabled = false;
      }, 700);

      return;
    }

    // Pick random face
    const pick = faces[Math.floor(Math.random() * faces.length)];

    // Highlight picked face
    if (ctx) {
      const dpr = window.devicePixelRatio || 1;
      const oW = camOverlay.width / dpr;
      const oH = camOverlay.height / dpr;
      ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
      ctx.fillRect(0, 0, oW, oH);
      ctx.clearRect(pick.x * scaleX, pick.y * scaleY, pick.width * scaleX, pick.height * scaleY);
      ctx.strokeStyle = '#ffeb3b';
      ctx.lineWidth = 6;
      ctx.strokeRect(pick.x * scaleX, pick.y * scaleY, pick.width * scaleX, pick.height * scaleX);
    }

    // Crop and show snapshot
    const cropCanvas = document.createElement('canvas');
    const sx = Math.max(0, Math.floor(pick.x));
    const sy = Math.max(0, Math.floor(pick.y));
    const sw = Math.floor(pick.width);
    const sh = Math.floor(pick.height);
    cropCanvas.width = sw;
    cropCanvas.height = sh;
    const cropCtx = cropCanvas.getContext('2d');
    cropCtx.drawImage(c, sx, sy, sw, sh, 0, 0, sw, sh);

    if (typeof showCameraSnapshot === 'function') showCameraSnapshot(cropCanvas.toDataURL('image/png'));
    if (typeof showWinner === 'function') showWinner('Camera Pick');
    return;
  }

  // Fallback: grid selection with zoom (4x4 grid for better coverage)
  console.warn('No faces detected, using 4x4 grid selection with zoom');
  const cols = 4;
  const rows = 4;
  const cellW = vw / cols;
  const cellH = vh / rows;
  const chosenIndex = Math.floor(Math.random() * (cols * rows));
  const colIdx = chosenIndex % cols;
  const rowIdx = Math.floor(chosenIndex / cols);

  // Calculate grid cell position and size (in video coordinates)
  const cellX = colIdx * cellW;
  const cellY = rowIdx * cellH;
  const cellCenterX = cellX + cellW / 2;
  const cellCenterY = cellY + cellH / 2;

  // Convert to display coordinates for overlay
  const cellX_display = cellX * scaleX;
  const cellY_display = cellY * scaleY;
  const cellW_display = cellW * scaleX;
  const cellH_display = cellH * scaleY;

  if (ctx) {
    const dpr = window.devicePixelRatio || 1;
    const oW = camOverlay.width / dpr;
    const oH = camOverlay.height / dpr;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
    ctx.fillRect(0, 0, oW, oH);
    ctx.clearRect(cellX_display, cellY_display, cellW_display, cellH_display);
    ctx.strokeStyle = '#ffeb3b';
    ctx.lineWidth = 6;
    ctx.strokeRect(cellX_display, cellY_display, cellW_display, cellH_display);
  }

  // Zoom in on the selected grid cell (similar to face detection)
  const cellCenterX_display = cellCenterX * scaleX;
  const cellCenterY_display = cellCenterY * scaleY;
  const cellWidth_display = cellW * scaleX;
  const cellHeight_display = cellH * scaleY;
  const targetSize = Math.min(videoRect.width, videoRect.height) * 0.65;
  const maxCellDisplay = Math.max(cellWidth_display, cellHeight_display);
  let zscale = Math.min(3, targetSize / Math.max(1, maxCellDisplay));
  zscale = Math.max(1, zscale);

  const mirroredNow = (camVideo.style && camVideo.style.transform && camVideo.style.transform.indexOf('scaleX(-1)') !== -1);
  const zscaleXSign = mirroredNow ? -1 : 1;
  const zscaleXTotal = zscale * zscaleXSign;

  const prevTransition = camVideo.style.transition || '';
  const prevTransformOrigin = camVideo.style.transformOrigin || '';
  const prevTransform = camVideo.style.transform || '';
  camVideo.style.transformOrigin = '0 0';
  camVideo.style.transition = 'transform 450ms cubic-bezier(.2,.9,.2,1)';

  const tx = (videoRect.width) / (2 * zscaleXTotal) - cellCenterX_display;
  const ty = (videoRect.height) / (2 * zscale) - cellCenterY_display;
  camVideo.style.transform = `translate(${tx}px, ${ty}px) scale(${zscaleXTotal}, ${zscale})`;

  if (camOverlay) camOverlay.style.opacity = '0';
  await new Promise(r => setTimeout(r, 500));

  // Crop the selected grid cell from the video frame
  const desiredCropW_video = Math.min(vw, Math.floor((targetSize / videoRect.width) * vw));
  const desiredCropH_video = Math.min(vh, Math.floor((targetSize / videoRect.height) * vh));
  let sx2 = Math.max(0, Math.floor(cellCenterX - desiredCropW_video / 2));
  let sy2 = Math.max(0, Math.floor(cellCenterY - desiredCropH_video / 2));
  sx2 = Math.min(sx2, vw - desiredCropW_video);
  sy2 = Math.min(sy2, vh - desiredCropH_video);
  const sw2 = Math.max(1, Math.floor(desiredCropW_video));
  const sh2 = Math.max(1, Math.floor(desiredCropH_video));

  const cropCanvas = document.createElement('canvas');
  cropCanvas.width = sw2;
  cropCanvas.height = sh2;
  const cropCtx = cropCanvas.getContext('2d');
  cropCtx.drawImage(c, sx2, sy2, sw2, sh2, 0, 0, sw2, sh2);

  if (typeof showCameraSnapshot === 'function') showCameraSnapshot(cropCanvas.toDataURL('image/png'));
  if (typeof showWinner === 'function') showWinner('Camera Pick');

  setTimeout(() => {
    camVideo.style.transition = prevTransition;
    camVideo.style.transform = prevTransform;
    camVideo.style.transformOrigin = prevTransformOrigin;
    if (camOverlay) { camOverlay.style.opacity = '1'; const ctx2 = camOverlay.getContext('2d'); if (ctx2) ctx2.clearRect(0,0,camOverlay.width,camOverlay.height);}
    const captureBtnNow = document.getElementById('camera-capture') || document.getElementById('cam-capture');
    if (captureBtnNow) captureBtnNow.disabled = false;
  }, 700);
};

// Patch the button click to use the fixed version
document.addEventListener('DOMContentLoaded', () => {
  const camCaptureBtn = document.getElementById('camera-capture') || document.getElementById('cam-capture');
  if (camCaptureBtn) {
    camCaptureBtn.onclick = () => window.pickRandomFromCameraFixed();
  }
});

const player = document.querySelector('audio');
const pads = [...document.querySelectorAll('section button')];
const status = document.querySelector('#play-status');
const volume = document.querySelector('#soundboard-volume');
const level = document.querySelector('#soundboard-level');
const resetBtn = document.querySelector('#soundboard-reset');
let activePad;
let request = 0;
let audio;

if ('audioSession' in navigator) {
  try { navigator.audioSession.type = 'playback'; } catch {}
}

function createAudio() {
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return null;
  const context = new AudioCtx();
  const gain = context.createGain();
  // Fit the full 5x signal into the wave shaper's input range of -1 to 1.
  const scale = context.createGain();
  scale.gain.value = 0.2;
  const limiter = context.createWaveShaper();
  const curve = new Float32Array(8193);
  // Restore the original signal exactly at normal and lower levels.
  const linear = new Float32Array([-5, 0, 5]);
  for (let i = 0; i < curve.length; i++) {
    const sample = 5 * (2 * i / (curve.length - 1) - 1);
    const peak = Math.abs(sample);
    curve[i] = peak <= 0.85 ? sample :
      Math.sign(sample) * (0.85 + 0.15 * Math.tanh((peak - 0.85) / 0.15));
  }
  const source = context.createMediaElementSource(player);
  source.connect(gain).connect(scale).connect(limiter).connect(context.destination);
  return { context, gain, limiter, linear, curve, source };
}

function updateVolume() {
  const percent = volume.valueAsNumber;
  level.value = percent + '%';
  volume.setAttribute('aria-valuetext', level.value);
  if (!audio) return;

  const { context, gain, limiter } = audio;
  const boosted = percent > 100;
  if (audio.boosted !== boosted) {
    limiter.curve = boosted ? audio.curve : audio.linear;
    audio.boosted = boosted;
  }
  const now = context.currentTime;
  if (percent === 0 || player.paused) gain.gain.setValueAtTime(percent / 100, now);
  else gain.gain.setTargetAtTime(percent / 100, now, 0.004);
}

function resetVolume() {
  volume.value = '100';
  updateVolume();
}

volume.addEventListener('input', updateVolume);
resetBtn.addEventListener('click', resetVolume);
resetVolume();

function clearPad() {
  activePad?.removeAttribute('data-playing');
  activePad = null;
}

async function play(pad) {
  const current = ++request;
  const name = pad.textContent;
  status.textContent = '';
  player.pause();
  clearPad();
  activePad = pad;
  pad.setAttribute('data-playing', '');
  try {
    if (!audio) {
      try {
        audio = createAudio();
        updateVolume();
      } catch {
        audio = null;
      }
    }
    const resumePromise = audio && audio.context.state !== 'running' ? audio.context.resume() : null;
    if (player.dataset.clip === name) player.load();
    else {
      player.src = clips[name];
      player.dataset.clip = name;
    }
    const playPromise = player.play();
    if (resumePromise) await resumePromise;
    await playPromise;
  } catch {
    if (current !== request) return;
    clearPad();
    status.textContent = 'Couldn’t play ' + name + '. Tap to try again.';
  }
}

pads.forEach(pad => pad.addEventListener('click', () => play(pad)));
player.addEventListener('ended', () => { if (player.ended) clearPad(); });
document.addEventListener('keydown', event => {
  if (event.defaultPrevented || event.isComposing || event.repeat || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
  const pad = pads.find(item => item.getAttribute('aria-keyshortcuts') === event.key);
  if (pad) { event.preventDefault(); pad.click(); }
});
window.addEventListener('pagehide', () => {
  ++request;
  player.pause();
  if (audio) void audio.context.suspend();
  clearPad();
});
window.addEventListener('pageshow', event => {
  if (event.persisted) resetVolume();
});

const offline = document.querySelector('#offline');
async function prepareOffline() {
  try {
    const script = new URL('./sw.js?v=4', location.href);
    const registration = await navigator.serviceWorker.register(script);
    const worker = [registration.installing, registration.waiting, registration.active]
      .find(candidate => candidate?.scriptURL === script.href);
    if (!worker) throw new Error('Soundboard offline worker unavailable');
    if (worker.state !== 'activated') {
      await new Promise((resolve, reject) => {
        function checkState() {
          if (worker.state === 'activated') resolve();
          else if (worker.state === 'redundant') reject(new Error('Soundboard offline install failed'));
          else return;
          worker.removeEventListener('statechange', checkState);
        }
        worker.addEventListener('statechange', checkState);
        checkState();
      });
    }
    offline.textContent = 'Ready offline';
  } catch {
    offline.textContent = 'Offline storage unavailable';
  }
}
prepareOffline();

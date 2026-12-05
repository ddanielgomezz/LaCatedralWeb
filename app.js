const audio = document.querySelector('#radio-audio');
const play = document.querySelector('.play');
const status = document.querySelector('#radio-status');
const volume = document.querySelector('#radio-volume');
const wave = document.querySelector('.radio-wave');

function updatePlayer(playing, message) {
  play.setAttribute('aria-pressed', String(playing));
  play.setAttribute('aria-label', playing ? 'Pausar la radio' : 'Escuchar la radio en vivo');
  status.textContent = message;
}

play.addEventListener('click', async () => {
  if (!audio.paused) {
    audio.pause();
    audio.removeAttribute('src');
    audio.load();
    updatePlayer(false, 'Vamos con vos');
    return;
  }
  audio.src = audio.dataset.stream;
  updatePlayer(true, 'Conectando…');
  try {
    await audio.play();
  } catch (error) {
    if (error.name !== 'AbortError') updatePlayer(false, 'Señal no disponible. Reintentá.');
  }
});
audio.addEventListener('playing', () => updatePlayer(true, 'Vamos con vos'));
audio.addEventListener('ended', () => updatePlayer(false, 'Vamos con vos'));
audio.addEventListener('error', () => updatePlayer(false, 'Señal no disponible. Reintentá.'));
audio.addEventListener('playing', () => wave.classList.add('is-playing'));
for (const event of ['pause', 'waiting', 'ended', 'error', 'emptied']) {
  audio.addEventListener(event, () => wave.classList.remove('is-playing'));
}
volume.addEventListener('input', () => {
  audio.volume = volume.valueAsNumber / 100;
});

const installOffer = document.querySelector('.install-offer');
const installAction = installOffer.querySelector('.install-action');
const installHint = installOffer.querySelector('.install-hint');
const standalone = window.matchMedia('(display-mode: standalone)');
const installDismissedKey = `la-catedral-install-dismissed:${new URL('.', location.href).pathname}`;
const appleMobile = /iPhone|iPad|iPod/.test(navigator.userAgent)
  || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const safariMac = /Macintosh/.test(navigator.userAgent) && /Version\/[\d.]+.*Safari\//.test(navigator.userAgent);
const safariInstallHint = appleMobile
  ? 'En Safari, tocá Compartir y elegí Agregar a pantalla de inicio. Si aparece Abrir como app web, activalo y tocá Agregar.'
  : safariMac ? 'En Safari, abrí Compartir y elegí Agregar al Dock.' : '';

let installDismissed = false;
let installPrompt;
let justInstalled = false;
try {
  installDismissed = localStorage.getItem(installDismissedKey) === 'true';
} catch {
  // The offer still works if storage is unavailable.
}

function updateInstallOffer() {
  const installed = justInstalled || standalone.matches || navigator.standalone === true;
  installOffer.hidden = !window.isSecureContext || installed || installDismissed || !(installPrompt || safariInstallHint);
  installAction.textContent = installPrompt ? 'Instalar' : 'Cómo instalar';
  if (!installPrompt) {
    installAction.setAttribute('aria-controls', installHint.id);
    installAction.setAttribute('aria-expanded', String(!installHint.hidden));
  }
}

window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault();
  installPrompt = event;
  installAction.removeAttribute('aria-controls');
  installAction.removeAttribute('aria-expanded');
  installHint.hidden = true;
  updateInstallOffer();
});
installAction.addEventListener('click', async () => {
  if (!installPrompt) {
    installHint.textContent = safariInstallHint;
    installHint.hidden = !installHint.hidden;
    installAction.setAttribute('aria-expanded', String(!installHint.hidden));
    return;
  }
  const prompt = installPrompt;
  installPrompt = undefined;
  try {
    await prompt.prompt();
  } finally {
    updateInstallOffer();
  }
});
installOffer.querySelector('.install-dismiss').addEventListener('click', () => {
  installDismissed = true;
  try {
    localStorage.setItem(installDismissedKey, 'true');
  } catch {
    // Keep it hidden for this visit even without storage.
  }
  updateInstallOffer();
});
window.addEventListener('appinstalled', () => {
  justInstalled = true;
  installPrompt = undefined;
  updateInstallOffer();
});
standalone.addEventListener('change', updateInstallOffer);
updateInstallOffer();

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(console.error);
}

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const backgroundVideo = document.querySelector('.background-video');
const backgroundMode = new URLSearchParams(location.search).get('fondo');

if (backgroundMode === 'pagina') {
  document.body.classList.add('page-video');
  document.body.prepend(document.querySelector('.video-backdrop'));
  document.querySelector('.background-options [aria-current]').removeAttribute('aria-current');
  document.querySelector('.background-options a[href="?fondo=pagina"]').setAttribute('aria-current', 'true');
}

function startBackgroundVideo() {
  if (reducedMotion.matches) return;
  backgroundVideo.muted = true;
  backgroundVideo.play().catch((error) => {
    if (error.name === 'NotAllowedError') {
      window.addEventListener('click', startBackgroundVideo, { once: true });
    }
  });
}

reducedMotion.addEventListener('change', (event) => {
  if (event.matches) backgroundVideo.pause();
  else startBackgroundVideo();
});
startBackgroundVideo();

for (const shelf of document.querySelectorAll('.video-shelf')) {
  const track = shelf.querySelector('.video-track');
  const controls = shelf.querySelector('.shelf-controls');
  const [previous, next] = controls.querySelectorAll('button');

  function updateControls() {
    const maxScroll = track.scrollWidth - track.clientWidth;
    previous.setAttribute('aria-disabled', String(track.scrollLeft <= 1));
    next.setAttribute('aria-disabled', String(track.scrollLeft >= maxScroll - 1));
  }

  controls.hidden = false;
  controls.addEventListener('click', (event) => {
    const button = event.target.closest('button');
    if (!button || button.getAttribute('aria-disabled') === 'true') return;
    const step = track.children[1].offsetLeft - track.children[0].offsetLeft;
    track.scrollBy({ left: step * Number(button.dataset.step), behavior: reducedMotion.matches ? 'instant' : 'smooth' });
  });
  track.addEventListener('scroll', updateControls, { passive: true });
  window.addEventListener('resize', updateControls);
  updateControls();
}

const videoDialog = document.querySelector('.video-dialog');
const videoFrame = videoDialog.querySelector('.video-frame');
const videoTitle = videoDialog.querySelector('h2');
const videoDirect = videoDialog.querySelector('.video-direct');

if (['http:', 'https:'].includes(location.protocol) && typeof videoDialog.showModal === 'function') {
  document.querySelector('.media-section').addEventListener('click', (event) => {
    const card = event.target.closest('.video-card');
    if (!card || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;

    event.preventDefault();
    const id = new URL(card.href).searchParams.get('v');
    videoTitle.textContent = card.querySelector('strong').textContent;
    videoDirect.href = card.href;

    const frame = document.createElement('iframe');
    frame.title = videoTitle.textContent;
    frame.src = `https://www.youtube-nocookie.com/embed/${id}?rel=0&playsinline=1`;
    frame.allow = 'encrypted-media; picture-in-picture; fullscreen';
    frame.allowFullscreen = true;
    frame.referrerPolicy = 'strict-origin-when-cross-origin';
    videoFrame.replaceChildren(frame);
    videoDialog.showModal();
  });
  videoDialog.addEventListener('close', () => videoFrame.replaceChildren());
}

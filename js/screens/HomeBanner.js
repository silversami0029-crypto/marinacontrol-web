import { t } from '../i18n.js';

import { store } from '../store.js';

const defaultPhotos = [
  'assets/images/home-marina_1.png',
  'assets/images/home-marina_2.png',
  'assets/images/home-marina_3.png',
  'assets/images/home-marina-alternate.png'
];

const bandarPhotos = [
  { src: 'assets/images/bandar_1.png', width: 1894, height: 491, cropTop: 90 },
  { src: 'assets/images/bandar_2.png', width: 1902, height: 490, cropTop: 282 },
  { src: 'assets/images/bandar_3.png', width: 1896, height: 497, cropTop: 65 }
];

export function isBandarHomeMarina() {
  return store.activeMarina?.name?.trim().toLowerCase() === 'bandar al rowdha';
}
const sanMateoPhotos = [
    'assets/images/sm-harbor_1.png',
    'assets/images/sm-harbor_2.png',
    'assets/images/sm-harbor_3.png'
];

const oysterPhotos = [
    { src: 'assets/images/oyster_1.png', width: 2170, height: 725, cropTop: 64, cropBottom: 65 },
    'assets/images/oyster_2.png',
    'assets/images/oyster_3.png'
];

function districtPhotos() {
    switch (store.activeMarina?.name?.trim().toLowerCase()) {
        case 'oyster point':
        case 'oyster point marina':
            return oysterPhotos;
        case 'pillar point harbor':
        case 'pillar point harbour':
        case 'san mateo harbor':
            return sanMateoPhotos;
        default:
            return null;
    }
}

export function isSanMateoHomeMarina() {
    return Boolean(districtPhotos());
}

function showBannerPhoto(layer, photo) {
  if (typeof photo === 'string') {
    layer.style.backgroundImage = `url("${photo}")`;
    return;
  }
  // Crop headlines or borders without editing the original PNGs.
  const ns = 'http://www.w3.org/2000/svg';
  const {src, width, height, cropTop, cropBottom = 0} = photo;
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', `0 ${cropTop} ${width} ${height - cropTop - cropBottom}`);
  svg.setAttribute('preserveAspectRatio', 'xMidYMid slice');
  svg.style.cssText = 'display:block;width:100%;height:100%;overflow:hidden;border-radius:inherit';
  const image = document.createElementNS(ns, 'image');
  image.setAttribute('href', new URL(src, document.baseURI).href);
  image.setAttribute('width', width);
  image.setAttribute('height', height);
  svg.append(image);
  layer.append(svg);
}

// Decorative photos only; the heading and clock remain stationary.
export function startHomeBanner(header) {
    const sources = isBandarHomeMarina() ? bandarPhotos : districtPhotos() ?? defaultPhotos;
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let disposed = false, paused = false, timer = null, index = 0, ready = [];
  const layers = sources.map(() => {
    const layer = document.createElement('span');
    layer.className = 'mc-home-photo';
    layer.setAttribute('aria-hidden', 'true');
    header.prepend(layer);
    return layer;
  });
  const button = document.createElement('button');
  button.type = 'button'; button.className = 'mc-home-photo-toggle'; button.hidden = true;
  header.appendChild(button);
  function schedule() {
    clearTimeout(timer); timer = null;
    button.hidden = motion.matches || ready.length < 3;
    button.textContent = paused ? t('Resume photos') : t('Pause photos');
    button.setAttribute('aria-label', paused ? t('Resume background photos') : t('Pause background photos'));
    if (disposed || paused || document.hidden || motion.matches || ready.length < 3) return;
    timer = setTimeout(() => {
      if (disposed || !header.isConnected) return;
      index = (index + 1) % ready.length;
      ready.forEach((entry,i) => entry.layer.classList.toggle('is-visible', i === index));
      schedule();
    }, 15000);
  }
  button.addEventListener('click', () => { paused = !paused; schedule(); });
  const loads = sources.map((photo,i) => new Promise(resolve => {
    const img = new Image();
    img.onload = () => resolve({photo,layer:layers[i]});
    img.onerror = () => resolve(null);
    img.src = typeof photo === 'string' ? photo : photo.src;
  }));
  Promise.all(loads).then(items => {
    if (disposed || !header.isConnected) return;
    ready = items.filter(Boolean);
    ready.forEach((entry,i) => {
      showBannerPhoto(entry.layer, entry.photo);
      entry.layer.classList.toggle('is-visible', i === 0);
    });
    schedule();
  });
  document.addEventListener('visibilitychange', schedule);
  motion.addEventListener('change', schedule);
  return () => {
    disposed = true; clearTimeout(timer);
    document.removeEventListener('visibilitychange', schedule);
    motion.removeEventListener('change', schedule);
    layers.forEach(layer => layer.remove()); button.remove();
  };
}

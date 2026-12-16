import {animateTitle, christmasMusic} from './ambience.js?v=4';
import {loadImage, frames, filters, compose, filterPreviews, stamps} from './print.js?v=11';
import {prepareRetouch, retouch} from './retouch.js?v=7';
import {drawChristmasPoem, penLetter} from './letter.js?v=10';
import {backdrops, prepareCutouts, makeCanvas, copyCamera, cutOut, drawPortrait, expandLegacyPortrait} from './background.js?v=12';


const el = id => document.getElementById(id);
const video = el('video');
const photos = [];
const cutouts = [];
const preview = el('portrait');
const live = makeCanvas(480,320);
let backgroundIndex = 0;
let segmenter;
let previewTimer;
const invitation = new URLSearchParams(location.hash.slice(1)).get('join');
const startMusic = christmasMusic(el('music'), el('soundtrack'));
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
let mode = 'solo';
let friends = [];
let stream;
let detector;
let retouchReady;
let frameIndex = 0;
let filterIndex = 3;
let stampIndex = 0;
let busy = false;
let countingDown = false;
let loading = false;

function status(message = '') {
  el('status').textContent = message;
  el('status').hidden = !message;
}

function render() {
  const complete = photos.length === 4;
  el('capture').hidden = complete;
  el('edit').hidden = !complete;
  el('counter').textContent = String(photos.length).padStart(2,'0')+' / 04';
  el('modes').hidden = mode === 'guest' || !!invitation;
  el('camera').hidden = !!stream;
  el('camera').disabled = busy || loading;
  video.hidden = !stream;
  el('shot').disabled = !stream || busy || complete;
  el('shot').setAttribute('aria-label','Take photo '+(photos.length+1));
  el('undo').disabled = busy || !photos.length;
  el('edit-undo').disabled = busy;
  el('duo-hint').hidden = mode !== 'host';
  el('invite').hidden = mode === 'guest' || !complete;
  el('invite').disabled = busy;
  preview.hidden = !backgroundIndex || complete;
  for (const id of ['capture-backgrounds','edit-backgrounds']) {
    Array.from(el(id).children).forEach((button,i) => {
      button.hidden = i===0 && mode!=='solo';
      button.disabled = busy || loading;
      button.setAttribute('aria-pressed', i===backgroundIndex);
    });
  }
  refreshPreview();
  for (const button of el('modes').children) {
    button.disabled = busy || photos.length>0;
    button.setAttribute('aria-pressed',button.dataset.mode===mode);
  }
  for (const [id, selected] of [['frames', frameIndex], ['filters', filterIndex], ['stamps', stampIndex]]) {
    Array.from(el(id).children).forEach((button,i) => button.setAttribute('aria-pressed', i === selected));
  }
}

function backdropPhotos() {
  if (!backgroundIndex) return photos;
  return photos.map((_,i) => {
    const photo = makeCanvas(720,480);
    drawPortrait(photo,backgroundIndex,cutouts[i],friends[i]);
    return photo;
  });
}

function printPhoto(updatePreviews = false) {
  const images = backdropPhotos();
  compose(el('print'),images,[],frameIndex,filterIndex,stampIndex,mode!=='solo');
  if (updatePreviews && images.length) filterPreviews(el('filters'),images[0]);
}

function cameraPortrait() {
  copyCamera(live,video);
  cutOut(live,segmenter,false);
  return live;
}

function refreshPreview() {
  clearTimeout(previewTimer);
  if (preview.hidden) return;
  const showLive = !busy || countingDown;
  let person;
  if (showLive && segmenter && video.videoWidth && video.readyState>=2) {
    try { person = cameraPortrait(); } catch {}
  }
  if (showLive || !stream || loading) drawPortrait(preview,backgroundIndex,person,friends[photos.length]);
  if (stream) previewTimer = setTimeout(refreshPreview,115);
}

async function ensureCutouts() {
  segmenter ||= await prepareCutouts();
  for (let i=0;i<photos.length;i++) {
    if (cutouts[i]) continue;
    const original = photos[i];
    const portrait = makeCanvas(original.naturalWidth,original.naturalHeight);
    portrait.getContext('2d').drawImage(original,0,0);
    cutOut(portrait,segmenter);
    cutouts[i] = portrait;
  }
}

async function changeBackground(index) {
  if (busy || loading || index===backgroundIndex) return;
  busy = true;
  status(index ? 'Preparing backdrop…' : '');
  render();
  try {
    if (index) await ensureCutouts();
    backgroundIndex = index;
    clearLink();
    status();
    if (photos.length===4) printPhoto(true);
  } catch {
    status('Backdrop unavailable. Make sure your face and shoulders are clearly visible.');
  } finally {
    busy = false;
    render();
  }
}

for (const id of ['capture-backgrounds','edit-backgrounds']) {
  backdrops.forEach(({name},i) => {
    const button = document.createElement('button');
    button.textContent = name;
    button.onclick = () => void changeBackground(i);
    el(id).append(button);
  });
}

function clearLink() {
  el('link').hidden = true;
  el('link').value = '';
}

function addChoice(parent, name, choose) {
  const button = document.createElement('button');
  button.textContent = name;
  if (parent === 'filters') button.className = 'filter-choice';
  button.onclick = () => {
    choose();
    status();
    clearLink();
    render();
    printPhoto();
  };
  el(parent).append(button);
  return button;
}
frames.forEach(({name},i) => addChoice('frames',name,() => { frameIndex=i; }));
filters.forEach((name,i) => addChoice('filters',name,() => { filterIndex=i; }));

stamps.forEach(({name,mark},i) => {
  const button = addChoice('stamps',mark || 'None',() => { stampIndex=i; });
  button.setAttribute('aria-label',name);
  button.title = name;
});

el('modes').onclick = event => {
  const requested = event.target.dataset.mode;
  if (!requested || busy || photos.length) return;
  if (requested===mode) return;
  mode = requested;
  if (mode==='host' && !backgroundIndex) {
    void changeBackground(3).then(() => {
      if (!backgroundIndex) { mode = 'solo'; render(); }
    });
  } else {
    status();
    render();
  }
};

el('camera').onclick = async () => {
  startMusic();
  status();
  busy = true;
  render();
  preloadRetouch();
  let opened;
  try {
    opened = await navigator.mediaDevices.getUserMedia({video:{facingMode:'user',width:{ideal:1920},height:{ideal:1080}},audio:false});
    video.srcObject = opened;
    await video.play();
    stream = opened;
  } catch {
    opened?.getTracks().forEach(track => track.stop());
    status('Camera unavailable. Allow camera access and try again.');
  } finally {
    busy = false;
    render();
  }
};

function preloadRetouch() {
  retouchReady ??= prepareRetouch().then(result => { detector = result; });
}

const delay = ms => new Promise(resolve => setTimeout(resolve,ms));
function flashScreen() {
  const flash = el('flash');
  const strength = reducedMotion ? .4 : 1;
  const animation = flash.animate([
    {opacity:strength}, {opacity:strength,offset:.74}, {opacity:0}
  ], {duration:355,easing:'linear'});
  return animation.finished;
}

el('shot').onclick = async () => {
  if (busy || !stream) return;
  busy = true;
  countingDown = true;
  status();
  render();
  try {
    for (let i=3;i>0;i--) {
      el('count').textContent = i;
      await delay(720);
    }
    countingDown = false;
    if (!video.videoWidth || video.readyState < 2) throw Error('No video frame');
    el('count').textContent = '';
    const flash = flashScreen();
    // Let the bright screen illuminate the face before grabbing the video frame.
    await delay(220);
    const canvas = makeCanvas(720,480);
    const context = copyCamera(canvas,video);

    await flash;
    if (!detector) await Promise.race([retouchReady,delay(900)]);
    if (detector) {
      try { retouch(context,detector.detect(canvas).faceLandmarks[0]); }
      catch (error) { console.debug('Retouch unavailable',error); }
    }
    const image = await loadImage(canvas.toDataURL('image/jpeg',.91));
    if (backgroundIndex) {
      segmenter ||= await prepareCutouts();
      cutOut(canvas,segmenter);
      cutouts[photos.length] = canvas;
    }
    photos.push(image);
    if (photos.length===4) {
      printPhoto(true);
      video.pause();
    }
  } catch {
    status(backgroundIndex ? 'Could not isolate a person. Face the camera and try again.' : 'That shot did not save. Try again.');
  } finally {
    countingDown = false;
    el('count').textContent = '';
    busy = false;
    render();
    if (photos.length===4) el('frame-label').focus();
  }
};

function retake() {
  if (busy || !photos.length) return;
  if (photos.length===4) void video.play().catch(() => {});
  photos.pop();
  cutouts.length = photos.length;
  clearLink();
  status();
  render();
  el('shot').focus();
}
el('undo').onclick = retake;
el('edit-undo').onclick = retake;

el('save').onclick = () => {
  const link = document.createElement('a');
  link.href = el('print').toDataURL('image/png');
  link.download = 'photo-strip.png';
  link.click();
};

const card = el('card');
const stars = card.querySelector('.card-stars');
for (let i = 0; i < 32; i++) {
  const star = document.createElement('i');
  star.textContent = i % 3 === 0 ? '✦' : '·';
  star.style.setProperty('--x', Math.random()*100+'%');
  star.style.setProperty('--y', Math.random()*96+'%');
  star.style.setProperty('--size', 7+Math.random()*15+'px');
  star.style.setProperty('--delay', .38+Math.random()*.8+'s');
  stars.append(star);
}
el('show-card').onclick = () => {
  el('card-photo').src = el('print').toDataURL('image/png');
  const poem = drawChristmasPoem();
  el('card-poem').textContent = poem.join(' ');
  penLetter(el('ink-letter'),poem);
  card.showModal();
};
card.addEventListener('click', event => {
  if (event.target === card) card.close();
});

el('invite').onclick = async () => {
  try {
    if (busy) return;
    busy = true;
    status('Preparing your invitation…');
    render();
    await ensureCutouts();
    const url = new URL(location.href);
    url.search = '';
    const compact = cutouts.map(image => {
      let canvas = makeCanvas(360,240);
      canvas.getContext('2d').drawImage(image,0,0,360,240);
      let data = canvas.toDataURL('image/webp',.65);
      const encoding = data.startsWith('data:image/webp') ? 'w' : 'p';
      if (encoding==='p') {
        canvas = makeCanvas(240,160);
        canvas.getContext('2d').drawImage(image,0,0,240,160);
        data = canvas.toDataURL('image/png');
      }
      return encoding+data.split(',')[1].replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
    });
    url.hash = 'join=' + ['v6',frameIndex,filterIndex,backgroundIndex || 3,stampIndex,...compact].join('.');
    el('link').value = url.href;
    el('link').hidden = false;
    try {
      await navigator.clipboard.writeText(url.href);
      status('Invitation link copied.');
    } catch {
      el('link').select();
      status('Copy the link to share it.');
    }
  } catch {
    status('Could not prepare the cutouts. Make sure all four shots clearly show you.');
  } finally {
    busy = false;
    render();
  }
};

async function openInvitation() {
  el('booth').hidden = false;
  mode = 'guest';
  backgroundIndex = 3;
  loading = true;
  render();
  preloadRetouch();
  try {
    const parts = invitation.split('.');
    const version = ['v6','v5','v4','v3','v2'].includes(parts[0]) ? parts.shift() : 'v1';
    const frame = parts.shift();
    const filter = version === 'v1' ? '0' : parts.shift();
    const hasCutouts = version==='v5' || version==='v6';
    const hasBackdropSlot = hasCutouts || version==='v4';
    const backdrop = hasBackdropSlot ? parts.shift() : '0';
    const stamp = hasBackdropSlot ? parts.shift() : '0';
    const modern = hasBackdropSlot || version==='v3';
    const indexPattern = modern ? /^[0-4]$/ : /^[0-3]$/;
    if (!indexPattern.test(frame) || !indexPattern.test(filter) || !/^[0-6]$/.test(backdrop) || !/^[0-3]$/.test(stamp) || parts.length!==4 ||
        parts.some(part => !/^[a-zA-Z0-9_-]{1,260000}$/.test(part))) throw Error('Invalid invitation');
    if (hasCutouts && (!/^[1-3]$/.test(backdrop) || parts.some(part => !/^[wp]/.test(part)))) {
      throw Error('Invalid cutout invitation');
    }
    segmenter = await prepareCutouts();
    friends = await Promise.all(parts.map(async part => {
      const encoding = hasCutouts ? part[0] : '';
      const data = (encoding ? part.slice(1) : part).replaceAll('-','+').replaceAll('_','/');
      const type = encoding==='w' ? 'webp' : encoding==='p' ? 'png' : 'jpeg';
      const image = await loadImage('data:image/'+type+';base64,'+data.padEnd(Math.ceil(data.length/4)*4,'='));
      if (encoding) return version==='v6' ? image : expandLegacyPortrait(image);
      const canvas = makeCanvas(image.naturalWidth,image.naturalHeight);
      canvas.getContext('2d').drawImage(image,0,0);
      cutOut(canvas,segmenter);
      return expandLegacyPortrait(canvas);
    }));
    if (hasCutouts) backgroundIndex = Number(backdrop);
    const oldFrames = version === 'v1' ? [3,2,4,2] : [3,2,2,4];
    const oldFilters = [0,1,3,2];
    frameIndex = modern ? Number(frame) : oldFrames[Number(frame)];
    filterIndex = modern ? Number(filter) : oldFilters[Number(filter)];
    stampIndex = Number(stamp);
    loading = false;
  } catch {
    status('This invitation could not be opened. Ask your friend to send it again.');
  }
  render();
}

el('enter').onclick = () => {
  startMusic();
  preloadRetouch();
  el('intro').hidden = true;
  el('booth').hidden = false;
  render();
  el('camera').focus();
};

if (invitation) {
  void openInvitation();
} else {
  el('intro').hidden = false;
  void animateTitle(el('magic'),el('intro-title').textContent);
  render();
}

addEventListener('pagehide',event => {
  if (!event.persisted) {
    clearTimeout(previewTimer);
    stream?.getTracks().forEach(track => track.stop());
  }
});

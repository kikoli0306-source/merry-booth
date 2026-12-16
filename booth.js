import {animateTitle, christmasMusic} from './ambience.js?v=4';
import {loadImage, frames, filters, compose, filterPreviews, stamps, photoRegions, drawKisses} from './print.js?v=15';
import {prepareRetouch, retouch, lightFace} from './retouch.js?v=15';
import {drawChristmasPoem, penLetter} from './letter.js?v=10';
import {ivoryBackdrop, prepareCutouts, makeCanvas, copyCamera, cutOut, drawPortrait, expandLegacyPortrait} from './background.js?v=14';
import {createShortLink, readShortLink, invitationFile, readInvitationFile} from './invitations.js?v=15';

const el = id => document.getElementById(id);
const video = el('video');
const photos = [];
const cutouts = [];
const preview = el('portrait');
const live = makeCanvas(480,320);
let backgroundIndex = 0;
let segmenter;
let previewTimer;
const inviteParams = new URLSearchParams(location.hash.slice(1));
const invitation = inviteParams.get('join');
const shortToken = inviteParams.get('i');
const printCanvas = el('print');
const basePrint = makeCanvas(1,1);
const kisses = [];
let placingKisses = false;
let sharePayload;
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
let invitationReady = false;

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
  el('camera').disabled = busy || loading || (mode==='guest' && !invitationReady);
  el('open-invite').disabled = busy || loading || photos.length>0;
  video.hidden = !stream;
  el('shot').disabled = !stream || busy || complete || (mode==='guest' && !invitationReady);
  el('shot').setAttribute('aria-label','Take photo '+(photos.length+1));
  el('undo').disabled = busy || !photos.length;
  el('edit-undo').disabled = busy;
  el('duo-hint').hidden = mode !== 'host';
  el('invite').hidden = mode === 'guest' || !complete;
  el('invite').disabled = busy;
  el('invite-note').hidden = el('invite').hidden;
  el('kiss-tool').setAttribute('aria-pressed',placingKisses);
  el('undo-kiss').disabled = kisses.length===0;
  el('kiss-help').hidden = !placingKisses;
  printCanvas.classList.toggle('placing-stickers',placingKisses);
  preview.hidden = !backgroundIndex || complete;
  el('capture-backgrounds').hidden = mode!=='solo';
  el('edit-backgrounds').parentElement.hidden = mode!=='solo';
  for (const id of ['capture-backgrounds','edit-backgrounds']) {
    for (const button of el(id).children) {
      button.disabled = busy || loading;
      button.setAttribute('aria-pressed', Number(button.dataset.backdrop)===backgroundIndex);
    }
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
    drawPortrait(photo,cutouts[i],friends[i]);
    return photo;
  });
}

function printPhoto(updatePreviews = false) {
  const images = backdropPhotos();
  compose(basePrint,images,[],frameIndex,filterIndex,stampIndex,mode!=='solo');
  paintStickers();
  if (updatePreviews && images.length) filterPreviews(el('filters'),images[0]);
}

function paintStickers() {
  printCanvas.width = basePrint.width;
  printCanvas.height = basePrint.height;
  printCanvas.getContext('2d').drawImage(basePrint,0,0);
  drawKisses(printCanvas,photoRegions(frameIndex,mode!=='solo'),kisses);
}

el('kiss-tool').onclick = () => {
  placingKisses = !placingKisses;
  render();
};

el('undo-kiss').onclick = () => {
  if (!kisses.length) return;
  kisses.pop();
  paintStickers();
  render();
};

printCanvas.onclick = event => {
  if (!placingKisses || photos.length!==4) return;
  const bounds = printCanvas.getBoundingClientRect();
  const x = (event.clientX-bounds.left)*printCanvas.width/bounds.width;
  const y = (event.clientY-bounds.top)*printCanvas.height/bounds.height;
  const regions = photoRegions(frameIndex,mode!=='solo');
  const photo = regions.findIndex(tile =>
    x>=tile.x && x<tile.x+tile.width && y>=tile.y && y<tile.y+tile.height
  );
  if (photo<0) return;
  const tile = regions[photo];
  kisses.push({photo,x:(x-tile.x)/tile.width,y:(y-tile.y)/tile.height});
  paintStickers();
  el('undo-kiss').disabled = false;
};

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
  if (showLive || !stream || loading) drawPortrait(preview,person,friends[photos.length]);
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
  for (const [index,name] of [[0,'Original'],[ivoryBackdrop,'Ivory Curtain']]) {
    const button = document.createElement('button');
    button.textContent = name;
    button.dataset.backdrop = index;
    button.onclick = () => void changeBackground(index);
    el(id).append(button);
  }
}

function clearLink() {
  el('invite-result').hidden = true;
  el('link').hidden = true;
  el('link').value = '';
  el('copy-invite').hidden = true;
  sharePayload = undefined;
}

function addChoice(parent, name, choose) {
  const button = document.createElement('button');
  button.textContent = name;
  if (parent === 'filters') button.className = 'filter-choice';
  button.onclick = () => {
    if (busy) return;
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
    void changeBackground(ivoryBackdrop).then(() => {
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
      try {
        const face = detector.detect(canvas).faceLandmarks[0];
        retouch(context,face);
        lightFace(context,face);
      }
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
  placingKisses = false;
  for (let i=kisses.length-1; i>=0; i--) {
    if (kisses[i].photo===photos.length) kisses.splice(i,1);
  }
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

function encodeInvite(width,quality) {
  const height = width*2/3;
  const compact = cutouts.map(image => {
    const canvas = makeCanvas(width,height);
    canvas.getContext('2d').drawImage(image,0,0,width,height);
    const data = canvas.toDataURL('image/webp',quality);
    const encoding = data.startsWith('data:image/webp') ? 'w' : 'p';
    return encoding+data.split(',')[1].replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
  });
  return ['v6',frameIndex,filterIndex,ivoryBackdrop,stampIndex,...compact].join('.');
}

async function copyInvite() {
  const input = el('link');
  try {
    await navigator.clipboard.writeText(input.value);
    status('Short link copied. It expires in seven days.');
  } catch {
    input.focus();
    input.select();
    status('Copy the selected link to share it.');
  }
}
el('copy-invite').onclick = copyInvite;

function compactInvite() {
  for (const width of [300,240,192,144,108]) {
    const payload = encodeInvite(width,.55);
    if (payload.length<=31_500) return payload;
  }
  throw Error('Invitation is too large');
}

el('invite').onclick = async () => {
  if (busy || photos.length!==4) return;
  if (el('link').value) { await copyInvite(); return; }
  busy = true;
  status('Creating your invitation…');
  render();
  try {
    await ensureCutouts();
    sharePayload ||= encodeInvite(360,.65);
    el('invite-result').hidden = false;
    try {
      el('link').value = await createShortLink(compactInvite(),location.href);
      el('link').hidden = false;
      el('copy-invite').hidden = false;
      await copyInvite();
    } catch {
      status('Short link unavailable. Try again or send the invitation file.');
    }
  } catch {
    status('Could not prepare the cutouts. Make sure all four shots clearly show you.');
  } finally {
    busy = false;
    render();
  }
};

el('download-invite').onclick = () => {
  if (!sharePayload) return;
  const blob = new Blob([invitationFile(sharePayload)],{type:'application/json'});
  const url = URL.createObjectURL(blob);
  const download = document.createElement('a');
  download.href = url;
  download.download = 'photo-booth-invitation.json';
  download.click();
  setTimeout(() => URL.revokeObjectURL(url),1000);
};

el('open-invite').onclick = () => el('invite-file').click();

el('invite-file').onchange = async event => {
  const [file] = event.target.files;
  event.target.value = '';
  if (!file || loading || busy || photos.length) return;
  try {
    if (file.size>1_050_000) throw Error('Invalid invitation size');
    const data = readInvitationFile(await file.text());
    await openInvitation(data);
  } catch {
    status('Choose a Photo Booth invitation file.');
  }
};

async function openInvitation(payload) {
  el('booth').hidden = false;
  mode = 'guest';
  invitationReady = false;
  backgroundIndex = ivoryBackdrop;
  loading = true;
  render();
  preloadRetouch();
  try {
    const data = payload ?? await readShortLink(shortToken);
    const parts = data.split('.');
    const version = ['v6','v5','v4','v3','v2'].includes(parts[0]) ? parts.shift() : 'v1';
    const frame = parts.shift();
    const filter = version === 'v1' ? '0' : parts.shift();
    const hasCutouts = version==='v5' || version==='v6';
    const hasBackdropSlot = hasCutouts || version==='v4';
    const backdrop = hasBackdropSlot ? parts.shift() : '0';
    const stamp = hasBackdropSlot ? parts.shift() : '0';
    const modern = hasBackdropSlot || version==='v3';
    const indexPattern = modern ? /^[0-4]$/ : /^[0-3]$/;
    const framePattern = version==='v6' ? /^[0-5]$/ : indexPattern;
    const stampPattern = version==='v6' ? /^[0-4]$/ : /^[0-3]$/;
    if (!framePattern.test(frame) || !indexPattern.test(filter) || !/^[0-6]$/.test(backdrop) || !stampPattern.test(stamp) || parts.length!==4 ||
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
    const oldFrames = version === 'v1' ? [3,2,4,2] : [3,2,2,4];
    const oldFilters = [0,1,3,2];
    frameIndex = modern ? Number(frame) : oldFrames[Number(frame)];
    filterIndex = modern ? Number(filter) : oldFilters[Number(filter)];
    stampIndex = Number(stamp)===4 ? 0 : Number(stamp);
    invitationReady = true;
    status();
  } catch {
    friends = [];
    status('This invitation is invalid, expired or unavailable. Ask your friend for a new link.');
  } finally {
    loading = false;
    render();
  }
}

el('enter').onclick = () => {
  startMusic();
  preloadRetouch();
  el('intro').hidden = true;
  el('booth').hidden = false;
  render();
  el('camera').focus();
};

if (invitation || shortToken) {
  void openInvitation(invitation);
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

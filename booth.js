import {animateTitle, christmasMusic} from './ambience.js?v=4';
import {cover, loadImage, frames, filters, compose, filterPreviews, paperColors, stamps} from './print.js?v=5';
import {prepareRetouch, retouch} from './retouch.js?v=4';

const el = id => document.getElementById(id);
const video = el('video');
const photos = [];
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
let paperIndex = 0;
let stampIndex = 0;
let busy = false;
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
  el('invite').hidden = mode !== 'host';
  el('invite').disabled = busy;
  el('reference').hidden = mode !== 'guest' || complete;
  if (!el('reference').hidden && friends[photos.length]) {
    el('reference').src = friends[photos.length].src;
  }
  for (const button of el('modes').children) {
    button.disabled = busy;
    button.setAttribute('aria-pressed',button.dataset.mode===mode);
  }
  for (const [id, selected] of [['frames', frameIndex], ['filters', filterIndex], ['colors', paperIndex], ['stamps', stampIndex]]) {
    Array.from(el(id).children).forEach((button,i) => button.setAttribute('aria-pressed', i === selected));
  }
}

function printPhoto() {
  compose(el('print'),photos,friends,frameIndex,filterIndex,paperIndex,stampIndex);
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

paperColors.forEach(({name,paper},i) => {
  const button = addChoice('colors',paper ? '' : 'Auto',() => { paperIndex=i; });
  button.setAttribute('aria-label',name);
  button.title = name;
  if (paper) button.style.setProperty('--swatch',paper);
});
stamps.forEach(({name,mark},i) => {
  const button = addChoice('stamps',mark || 'None',() => { stampIndex=i; });
  button.setAttribute('aria-label',name);
  button.title = name;
});

el('modes').onclick = event => {
  const requested = event.target.dataset.mode;
  if (!requested || busy) return;
  mode = requested;
  status();
  render();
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
  status();
  render();
  try {
    for (let i=3;i>0;i--) {
      el('count').textContent = i;
      await delay(720);
    }
    if (!video.videoWidth || video.readyState < 2) throw Error('No video frame');
    el('count').textContent = '';
    const flash = flashScreen();
    // Let the bright screen illuminate the face before grabbing the video frame.
    await delay(220);
    const canvas = document.createElement('canvas');
    canvas.width = mode==='guest' ? 480 : 720;
    canvas.height = mode==='guest' ? 640 : 480;
    const context = canvas.getContext('2d',{willReadFrequently:true});
    context.save();
    context.translate(canvas.width,0);
    context.scale(-1,1);
    cover(context,video,video.videoWidth,video.videoHeight,0,0,canvas.width,canvas.height);
    context.restore();

    await flash;
    if (!detector) await Promise.race([retouchReady,delay(900)]);
    if (detector) {
      try { retouch(context,detector.detect(canvas).faceLandmarks[0]); }
      catch (error) { console.debug('Retouch unavailable',error); }
    }
    photos.push(await loadImage(canvas.toDataURL('image/jpeg',.91)));
    if (photos.length===4) {
      printPhoto();
      filterPreviews(el('filters'), photos[0], friends[0]);
      video.pause();
    }
  } catch {
    status('That shot did not save. Try again.');
  } finally {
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
  card.showModal();
};
card.addEventListener('click', event => {
  if (event.target === card) card.close();
});

el('invite').onclick = async () => {
  try {
    const url = new URL(location.href);
    url.search = '';
    const compact = photos.map(image => {
      const canvas = document.createElement('canvas');
      canvas.width = 188;
      canvas.height = 250;
      cover(canvas.getContext('2d'),image,image.naturalWidth,image.naturalHeight,0,0,188,250);
      return canvas.toDataURL('image/jpeg',.46).split(',')[1].replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
    });
    url.hash = 'join=' + ['v4',frameIndex,filterIndex,paperIndex,stampIndex,...compact].join('.');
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
    status('The invitation could not be created. Try again.');
  }
};

async function openInvitation() {
  el('booth').hidden = false;
  mode = 'guest';
  loading = true;
  render();
  preloadRetouch();
  try {
    const parts = invitation.split('.');
    const version = ['v4','v3','v2'].includes(parts[0]) ? parts.shift() : 'v1';
    const frame = parts.shift();
    const filter = version === 'v1' ? '0' : parts.shift();
    const paper = version === 'v4' ? parts.shift() : '0';
    const stamp = version === 'v4' ? parts.shift() : '0';
    const modern = version === 'v4' || version === 'v3';
    const indexPattern = modern ? /^[0-4]$/ : /^[0-3]$/;
    if (!indexPattern.test(frame) || !indexPattern.test(filter) || !/^[0-6]$/.test(paper) || !/^[0-3]$/.test(stamp) || parts.length!==4 ||
        parts.some(part => !/^[a-zA-Z0-9_-]{1,40000}$/.test(part))) throw Error('Invalid invitation');
    friends = await Promise.all(parts.map(part => {
      const data = part.replaceAll('-','+').replaceAll('_','/');
      return loadImage('data:image/jpeg;base64,'+data.padEnd(Math.ceil(data.length/4)*4,'='));
    }));
    const oldFrames = version === 'v1' ? [3,2,4,2] : [3,2,2,4];
    const oldFilters = [0,1,3,2];
    frameIndex = modern ? Number(frame) : oldFrames[Number(frame)];
    filterIndex = modern ? Number(filter) : oldFilters[Number(filter)];
    paperIndex = Number(paper);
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
  if (!event.persisted) stream?.getTracks().forEach(track => track.stop());
});

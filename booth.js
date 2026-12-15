const themes = [
  {name:'圣诞', paper:'#781f2b', ink:'#fff1d7', blank:'#581622', caption:'❄  Merry Christmas  ❄'},
  {name:'美式复古', paper:'#f0e5ce', ink:'#2b231c', blank:'#ded1b6', caption:'American Photo Booth'},
  {name:'小鹿', paper:'#e3cfb7', ink:'#573925', blank:'#cbb397', caption:'✧  Woodland Wishes  ✧'},
  {name:'经典黑白', paper:'#eae9e6', ink:'#171717', blank:'#d4d3d0', caption:'Merry Booth'}
];
const filters = [
  {name:'原色', css:'none'},
  {name:'黑白', css:'grayscale(1)'},
  {name:'暖调胶片', css:'sepia(.44) saturate(.83)'},
  {name:'高反差', css:'contrast(1.24)'}
];
const el = id => document.getElementById(id);
const photos = [];
let themeIndex = 3;
let filterIndex = 0;
const legacyThemes = [0, 1, 3, 2];
let mode = 'solo';
let hostPhotos = [];
let stream;
let busy = false;
let loading = false;
const inviteId = new URLSearchParams(location.hash.slice(1)).get('join');
const status = message => { el('status').textContent = message; };

function render() {
  const theme = themes[themeIndex];
  el('print').dataset.theme = themeIndex;
  el('print').style.setProperty('--photo-filter', filters[filterIndex].css);
  el('counter').textContent = String(photos.length).padStart(2,'0') + ' / 04';
  el('edit').hidden = photos.length < 4;
  for (const key of ['paper','ink','blank']) el('print').style.setProperty('--'+key, theme[key]);
  el('caption').textContent = theme.caption;
  el('grid').replaceChildren(...Array.from({length:4}, (_, i) => {
    const cell = document.createElement('div');
    cell.className = mode === 'guest' ? 'cell duo' : 'cell';
    const sources = mode === 'guest' ? [hostPhotos[i], photos[i]] : [photos[i]];
    for (const source of sources) {
      if (!source) {
        const empty = document.createElement('span');
        empty.className = 'empty';
        empty.textContent = String(i+1).padStart(2,'0');
        cell.append(empty);
        continue;
      }
      const img = new Image();
      img.src = source;
      img.alt = '第 '+(i+1)+' 格';
      cell.append(img);
    }
    return cell;
  }));
  const complete = photos.length === 4;
  el('camera').hidden = !!stream;
  el('camera').disabled = loading || busy || complete;
  el('shot').hidden = !stream;
  el('shot').textContent = complete ? '已拍满四格' : '拍第 '+(photos.length+1)+' 格';
  el('shot').disabled = loading || busy || complete;
  el('upload').disabled = loading || busy || complete;
  el('undo').disabled = busy || !photos.length;
  el('save').disabled = busy || !complete;
  el('invite').hidden = mode !== 'host' || !complete;
  el('invite').disabled = busy;
  el('reference').hidden = mode !== 'guest' || complete;
  if (!el('reference').hidden) el('reference').src = hostPhotos[photos.length];
  el('modes').hidden = mode === 'guest' || !!inviteId;
  for (const button of el('modes').children) {
    button.disabled = busy;
    button.setAttribute('aria-pressed', button.dataset.mode === mode);
  }
  Array.from(el('styles').children).forEach((button,i) => {
    button.setAttribute('aria-pressed', i === themeIndex);
    button.disabled = busy;
  });
  Array.from(el('filters').children).forEach((button,i) => {
    button.setAttribute('aria-pressed', i === filterIndex);
    button.disabled = busy;
  });
}

function clearLink() {
  el('link').hidden = true;
  el('link').value = '';
}
themes.forEach(({name}, index) => {
  const button = document.createElement('button');
  button.textContent = name;
  button.onclick = () => { themeIndex = index; clearLink(); render(); };
  el('styles').append(button);
});
filters.forEach(({name}, index) => {
  const button = document.createElement('button');
  button.textContent = name;
  button.onclick = () => { filterIndex = index; clearLink(); render(); };
  el('filters').append(button);
});
el('modes').onclick = event => {
  if (!event.target.dataset.mode) return;
  mode = event.target.dataset.mode;
  clearLink();
  status(mode === 'host' ? '先拍满四格，再把邀请链接发给好友。' : '拍满四格即可下载。');
  render();
};

el('camera').onclick = async () => {
  busy = true;
  render();
  let opened;
  try {
    opened = await navigator.mediaDevices.getUserMedia({video:{facingMode:'user'},audio:false});
    const video = el('video');
    video.srcObject = opened;
    await video.play();
    stream = opened;
    video.hidden = false;
    el('placeholder').hidden = true;
    status('按下快门后，有 3 秒准备时间。');
  } catch {
    opened?.getTracks().forEach(track => track.stop());
    status('相机暂时打不开，可以检查浏览器权限，或选择已有照片。');
  } finally { busy = false; render(); }
};

function cover(ctx, source, sw, sh, x, y, w, h) {
  const scale = Math.max(w/sw,h/sh);
  const cropW = w/scale, cropH = h/scale;
  ctx.drawImage(source,(sw-cropW)/2,(sh-cropH)/2,cropW,cropH,x,y,w,h);
}
function capture(source,w,h,mirror) {
  const canvas = document.createElement('canvas');
  canvas.width = 480;
  canvas.height = 375;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0,0,480,375);
  if (mirror) { ctx.translate(480,0); ctx.scale(-1,1); }
  cover(ctx,source,w,h,0,0,480,375);
  photos.push(canvas.toDataURL('image/jpeg',0.86));
  status(photos.length === 4 ? '四格拍齐了！' : '已完成 '+photos.length+' / 4 格');
}
const delay = ms => new Promise(resolve => setTimeout(resolve,ms));
el('shot').onclick = async () => {
  busy = true;
  render();
  try {
    for (let i=3;i>0;i--) { el('count').textContent = i; await delay(1000); }
    const video = el('video');
    if (!video.videoWidth || video.readyState < 2) throw Error();
    capture(video,video.videoWidth,video.videoHeight,true);
    el('count').textContent = '';
    el('flash').animate([{opacity:1},{opacity:0}], {duration:210, easing:'ease-out'});
    await delay(210);
  } catch { status('这格没有拍成功，请再试一次。'); }
  finally { el('count').textContent = ''; busy = false; render(); }
};
el('upload').onclick = () => el('file').click();
el('file').onchange = async () => {
  const file = el('file').files[0];
  el('file').value = '';
  if (!file || busy || photos.length === 4) return;
  busy = true;
  render();
  try {
    const bitmap = await createImageBitmap(file);
    try { capture(bitmap,bitmap.width,bitmap.height,false); }
    finally { bitmap.close(); }
  } catch { status('无法读取这张照片，请试试 JPG 或 PNG。'); }
  finally { busy = false; render(); }
};
el('undo').onclick = () => {
  photos.pop();
  clearLink();
  status('可以重新拍第 '+(photos.length+1)+' 格。');
  render();
};

async function loadImage(src) {
  const image = new Image();
  image.src = src;
  await image.decode();
  return image;
}
el('save').onclick = async () => {
  busy = true;
  render();
  try {
    const theme = themes[themeIndex];
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 872;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = theme.paper;
    ctx.fillRect(0,0,canvas.width,canvas.height);
    const images = await Promise.all(photos.map(loadImage));
    const hosts = await Promise.all(hostPhotos.map(loadImage));
    images.forEach((img,i) => {
      const x = 24 + (i%2)*496, y = 24 + Math.floor(i/2)*391;
      if (hosts.length) cover(ctx,hosts[i],hosts[i].naturalWidth,hosts[i].naturalHeight,x,y,240,375);
      cover(ctx,img,480,375,x+(hosts.length ? 240 : 0),y,hosts.length ? 240 : 480,375);
    });
    applyPrintFilter(ctx);
    ctx.fillStyle = theme.ink;
    if (themeIndex === 1 || themeIndex === 2) {
      ctx.strokeStyle = theme.ink;
      ctx.lineWidth = 2;
      if (themeIndex === 2) ctx.setLineDash([4,6]);
      ctx.strokeRect(11,11,1002,850);
    }
    ctx.font = 'italic 35px Georgia';
    ctx.textAlign = 'center';
    ctx.fillText(theme.caption,512,838);
    const link = document.createElement('a');
    link.href = canvas.toDataURL('image/png');
    link.download = 'merry-booth.png';
    link.click();
  } catch { status('生成图片失败，请重试。'); }
  finally { busy = false; render(); }
};

el('invite').onclick = async () => {
  busy = true;
  status('正在生成邀请链接…');
  render();
  try {
    const compact = await Promise.all(photos.map(async source => {
      const photo = await loadImage(source);
      const canvas = document.createElement('canvas');
      canvas.width = 240;
      canvas.height = 188;
      cover(canvas.getContext('2d'),photo,480,375,0,0,240,188);
      return canvas.toDataURL('image/jpeg',0.54).split(',')[1];
    }));
    const url = new URL(location.href);
    const encoded = compact.map(value => value.replaceAll('+','-').replaceAll('/','_').replace(/=+$/,''));
    url.hash = 'join=' + ['v2',themeIndex,filterIndex,...encoded].join('.');
    el('link').value = url.href;
    el('link').hidden = false;
    el('link').select();
    try {
      await navigator.clipboard.writeText(url.href);
      status('邀请链接已复制，可以发给好友。');
    } catch { status('长按或选中链接即可复制。'); }
  } catch { status('生成链接失败，请重试。'); }
  finally { busy = false; render(); }
};
async function start() {
  loading = !!inviteId;
  render();
  if (!inviteId) { status('拍满四格即可下载。'); return; }
  try {
    const tokens = inviteId.split('.');
    const modern = tokens[0] === 'v2';
    if (modern) tokens.shift();
    const theme = tokens.shift();
    const filter = modern ? tokens.shift() : '0';
    const encoded = tokens;
    if (!/^[0-3]$/.test(theme) || !/^[0-3]$/.test(filter) || encoded.length !== 4 ||
        encoded.some(value => !/^[a-zA-Z0-9_-]{1,40000}$/.test(value))) throw Error();
    hostPhotos = encoded.map(value => 'data:image/jpeg;base64,' + value.replaceAll('-','+').replaceAll('_','/'));
    await Promise.all(hostPhotos.map(loadImage));
    themeIndex = modern ? Number(theme) : legacyThemes[Number(theme)];
    filterIndex = Number(filter);
    el('camera-hint').textContent = '打开相机补拍这一格';
    mode = 'guest';
    loading = false;
    status('好友在左，你在右。跟着照片逐格补拍，拍完即可下载合照。');
  } catch {
    hostPhotos = [];
    status('这个邀请打不开，请向好友索取新的链接。');
  }
  render();
}
addEventListener('pagehide', event => {
  if (!event.persisted) stream?.getTracks().forEach(track => track.stop());
});
function applyPrintFilter(ctx) {
  if (filterIndex === 0) return;
  for (const y of [24, 415]) {
    for (const x of [24, 520]) {
      const pixels = ctx.getImageData(x,y,480,375);
      const data = pixels.data;
      for (let i=0;i<data.length;i+=4) {
        const r = data[i], g = data[i+1], b = data[i+2];
        if (filterIndex === 1) {
          data[i] = data[i+1] = data[i+2] = .2126*r + .7152*g + .0722*b;
        } else if (filterIndex === 2) {
          const warm = [.733*r+.338*g+.083*b,.154*r+.862*g+.074*b,.12*r+.235*g+.699*b];
          const luminance = .213*warm[0]+.715*warm[1]+.072*warm[2];
          for (let n=0;n<3;n++) data[i+n] = warm[n]*.83+luminance*.17;
        } else {
          for (let n=0;n<3;n++) data[i+n] = (data[i+n]-127.5)*1.24+127.5;
        }
      }
      ctx.putImageData(pixels,x,y);
    }
  }
}

for (let i=0;i<40;i++) {
  const flake = document.createElement('span');
  flake.className = 'flake';
  flake.textContent = i%7 === 0 ? '❄' : i%4 === 0 ? '✧' : '·';
  const duration = 12 + Math.random()*17;
  flake.style.setProperty('--left', Math.random()*100+'%');
  flake.style.setProperty('--size', 7 + Math.random()*13+'px');
  flake.style.setProperty('--opacity', .14 + Math.random()*.53);
  flake.style.setProperty('--duration', duration+'s');
  flake.style.setProperty('--delay', -Math.random()*duration+'s');
  el('snow').append(flake);
}
el('enter').onclick = () => {
  el('intro').hidden = true;
  el('booth').hidden = false;
  el('camera-title').focus();
};
start();

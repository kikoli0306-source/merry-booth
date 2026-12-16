const maxFileLength = 1_050_000;

export function invitationFile(payload) {
  return JSON.stringify({type:'photo-booth-invitation',payload});
}

export function readInvitationFile(text) {
  if (text.length>maxFileLength) throw Error('Invalid invitation size');
  const file = JSON.parse(text);
  if (file.type!=='photo-booth-invitation' || typeof file.payload!=='string' ||
      !file.payload.startsWith('v6.')) throw Error('Invalid invitation file');
  return file.payload;
}

const relay = 'https://dpaste.com';
const inviteId = /^[A-Z0-9]{6,16}$/i;
const encoded = /^[A-Za-z0-9_-]+$/;
const maxRelayLength = 43_000;

function encode(bytes) {
  let text = '';
  for (let i=0; i<bytes.length; i+=8192) {
    text += String.fromCharCode(...bytes.subarray(i,i+8192));
  }
  return btoa(text).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
}

function decode(text) {
  return Uint8Array.from(atob(text.replaceAll('-','+').replaceAll('_','/')),letter=>letter.charCodeAt(0));
}

export async function createShortLink(payload,page) {
  const key = crypto.getRandomValues(new Uint8Array(16));
  const nonce = crypto.getRandomValues(new Uint8Array(12));
  const cipher = await crypto.subtle.importKey('raw',key,'AES-GCM',false,['encrypt']);
  const encrypted = await crypto.subtle.encrypt({name:'AES-GCM',iv:nonce},cipher,new TextEncoder().encode(payload));
  const content = encode(nonce)+'.'+encode(new Uint8Array(encrypted));
  if (content.length>maxRelayLength) throw Error('Invitation is too large');
  const response = await fetch(relay+'/api/v2/',{
    method:'POST',
    body:new URLSearchParams({content,expiry_days:'7'}),
    credentials:'omit',
    signal:AbortSignal.timeout(12_000)
  });
  if (!response.ok) throw Error('Could not store invitation');
  const location = new URL((await response.text()).trim(),relay);
  const id = location.pathname.slice(1);
  if (location.origin!==relay || !inviteId.test(id)) throw Error('Invalid invitation address');
  const url = new URL(page);
  url.search = '';
  url.hash = 'i='+id+'.'+encode(key);
  return url.href;
}

export async function readShortLink(token) {
  const [id,secret,...extra] = token.split('.');
  if (!inviteId.test(id) || !/^[A-Za-z0-9_-]{22}$/.test(secret) || extra.length) throw Error('Invalid invitation');
  const response = await fetch(relay+'/'+id+'.txt',{
    credentials:'omit',
    signal:AbortSignal.timeout(12_000)
  });
  if (!response.ok) throw Error('Invitation expired or unavailable');
  const content = (await response.text()).trim();
  const [nonce,encrypted,...rest] = content.split('.');
  if (content.length>maxRelayLength || !/^[A-Za-z0-9_-]{16}$/.test(nonce) ||
      !encrypted || !encoded.test(encrypted) || rest.length) throw Error('Invalid invitation data');
  const key = await crypto.subtle.importKey('raw',decode(secret),'AES-GCM',false,['decrypt']);
  const payload = await crypto.subtle.decrypt({name:'AES-GCM',iv:decode(nonce)},key,decode(encrypted));
  return new TextDecoder().decode(payload);
}

export const maxFileLength = 1_050_000;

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

// Space requests one second apart, including when an invitation spans several relay entries.
let relayQueue = Promise.resolve();
let nextRequest = 0;

function relayRequest(path,options={}) {
  const request = relayQueue.then(async () => {
    const wait = nextRequest-Date.now();
    if (wait>0) await new Promise(resolve => setTimeout(resolve,wait));
    nextRequest = Date.now()+1050;
    const response = await fetch(relay+path,{
      ...options, credentials:'omit', signal:AbortSignal.timeout(12_000)
    });
    if (!response.ok) throw Error('Invitation relay unavailable');
    return (await response.text()).trim();
  });
  relayQueue = request.catch(() => {});
  return request;
}

export async function createShortLink(payload,page) {
  if (!payload || payload.length>maxFileLength) throw Error('Invalid invitation size');
  const key = crypto.getRandomValues(new Uint8Array(16));
  const nonce = crypto.getRandomValues(new Uint8Array(12));
  const cipher = await crypto.subtle.importKey('raw',key,'AES-GCM',false,['encrypt']);
  const encrypted = await crypto.subtle.encrypt({name:'AES-GCM',iv:nonce},cipher,new TextEncoder().encode(payload));
  const content = encode(nonce)+'.'+encode(new Uint8Array(encrypted));
  const ids = [];
  for (let offset=0; offset<content.length; offset+=maxRelayLength) {
    const chunk = content.slice(offset,offset+maxRelayLength);
    const address = await relayRequest('/api/v2/',{
      method:'POST', body:new URLSearchParams({content:chunk,expiry_days:'7'})
    });
    const location = new URL(address,relay);
    const id = location.pathname.slice(1);
    if (location.origin!==relay || !inviteId.test(id)) throw Error('Invalid invitation address');
    ids.push(id);
  }
  const url = new URL(page);
  url.search = '';
  url.hash = 'i='+ids.join('-')+'.'+encode(key);
  return url.href;
}

export async function readShortLink(token) {
  const [locator,secret,...extra] = token.split('.');
  const ids = locator.split('-');
  const maxChunks = Math.ceil((maxFileLength+64)*4/3/maxRelayLength);
  if (ids.length>maxChunks || !ids.every(id => inviteId.test(id)) ||
      !/^[A-Za-z0-9_-]{22}$/.test(secret) || extra.length) throw Error('Invalid invitation');
  const chunks = [];
  for (const id of ids) {
    const chunk = await relayRequest('/'+id+'.txt');
    if (!chunk.length || chunk.length>maxRelayLength) throw Error('Invalid invitation data');
    chunks.push(chunk);
  }
  const [nonce,encrypted,...rest] = chunks.join('').split('.');
  if (!/^[A-Za-z0-9_-]{16}$/.test(nonce) ||
      !encrypted || !encoded.test(encrypted) || rest.length) throw Error('Invalid invitation data');
  const key = await crypto.subtle.importKey('raw',decode(secret),'AES-GCM',false,['decrypt']);
  const payload = await crypto.subtle.decrypt({name:'AES-GCM',iv:decode(nonce)},key,decode(encrypted));
  return new TextDecoder().decode(payload);
}

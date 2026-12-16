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

export class InvitationError extends Error {}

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
    return response;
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
    const response = await relayRequest('/api/v2/',{
      method:'POST', body:new URLSearchParams({content:chunk,expiry_days:'7'})
    });
    if (!response.ok) throw Error('Could not store invitation');
    const location = new URL((await response.text()).trim(),relay);
    const id = location.pathname.slice(1);
    if (location.origin!==relay || !inviteId.test(id)) throw Error('Invalid invitation address');
    ids.push(id);
  }
  const url = new URL(page);
  url.search = '?duo=1';
  url.hash = 'i='+ids.join('-')+'.'+encode(key);
  return url.href;
}

export async function readShortLink(token) {
  const [locator,secret,...extra] = token.split('.');
  const ids = locator.split('-');
  const maxChunks = Math.ceil((maxFileLength+64)*4/3/maxRelayLength);
  if (ids.length>maxChunks || !ids.every(id => inviteId.test(id)) ||
      !/^[A-Za-z0-9_-]{22}$/.test(secret) || extra.length) throw new InvitationError('The invite link is incomplete. Copy the full link from your message and paste it into Safari or Chrome.');
  if (!globalThis.crypto?.subtle) {
    throw new InvitationError('Open the full invite link in Safari or Chrome to unlock the photos.');
  }
  const chunks = [];
  for (const id of ids) {
    let response;
    for (let attempt=0; attempt<3; attempt++) {
      response = await relayRequest('/'+id+'.txt').catch(() => null);
      if (response?.ok) break;
      if ([404,410].includes(response?.status)) {
        throw new InvitationError('Some invitation photos have expired or are missing. Ask for a new link.');
      }
      if (attempt<2) await new Promise(resolve => setTimeout(resolve,2000*(attempt+1)));
    }
    if (!response?.ok) throw new InvitationError('Could not download the invitation photos. Try again in Safari or Chrome.');
    const chunk = (await response.text()).trim();
    if (!chunk.length || chunk.length>maxRelayLength) throw Error('Invalid invitation data');
    chunks.push(chunk);
  }
  const [nonce,encrypted,...rest] = chunks.join('').split('.');
  if (!/^[A-Za-z0-9_-]{16}$/.test(nonce) ||
      !encrypted || !encoded.test(encrypted) || rest.length) throw Error('Invalid invitation data');
  const key = await crypto.subtle.importKey('raw',decode(secret),'AES-GCM',false,['decrypt']);
  const payload = await crypto.subtle.decrypt({name:'AES-GCM',iv:decode(nonce)},key,decode(encrypted)).catch(() => {
    throw new InvitationError('Could not unlock the photos. Copy the full invitation link or ask for a new one.');
  });
  return new TextDecoder().decode(payload);
}

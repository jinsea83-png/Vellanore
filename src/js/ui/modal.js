// 모달 스택 · 토스트 관리
import { $, h } from '../util.js';

const stack = [];
let rootEl = null;

function root() {
  if (!rootEl) rootEl = $('#modal-root');
  return rootEl;
}

export function modalCount() { return stack.length; }
export function topModal() { return stack[stack.length - 1] || null; }

export function openModal(nodeOrBuilder, opts = {}) {
  const layer = h('div', { class: 'modal-layer' + (opts.layerClass ? ' ' + opts.layerClass : '') });
  const scrim = h('div', { class: 'modal-scrim' });
  layer.appendChild(scrim);
  const node = typeof nodeOrBuilder === 'function' ? nodeOrBuilder({ close: () => closeModal(layer) }) : nodeOrBuilder;
  layer.appendChild(node);
  root().appendChild(layer);
  const entry = { layer, node, onClose: opts.onClose, closeOnScrim: opts.closeOnScrim !== false };
  stack.push(entry);
  if (entry.closeOnScrim) scrim.addEventListener('click', () => closeModal(layer));
  if (opts.onOpen) opts.onOpen(entry);
  return entry;
}

export function closeModal(layer) {
  let idx = -1;
  if (layer) idx = stack.findIndex(e => e.layer === layer || e.node === layer);
  else idx = stack.length - 1;
  if (idx < 0) return false;
  const [entry] = stack.splice(idx, 1);
  if (entry.layer && entry.layer.parentNode) entry.layer.parentNode.removeChild(entry.layer);
  if (entry.onClose) { try { entry.onClose(); } catch (e) { /* ignore */ } }
  return true;
}

export function closeTopModal() { return closeModal(); }
export function closeAllModals() { while (stack.length) closeModal(); }

export function toast(msg, kind = '', ms = 1800) {
  const r = $('#toast-root');
  if (!r) return;
  const t = h('div', { class: 'toast' + (kind ? ' ' + kind : ''), text: msg });
  r.appendChild(t);
  while (r.children.length > 2) r.removeChild(r.firstChild);
  setTimeout(() => { if (t.parentNode === r) r.removeChild(t); }, ms);
}

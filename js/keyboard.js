// Sideways on-screen keyboard. When the app is turned (phone held upright), the phone's own keyboard
// would pop up the wrong way, so text fields use this keyboard instead.
import { isRotated } from './phone.js';

const ROWS = ['1234567890', 'QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'];
let kb = null, target = null, shift = false;

function build() {
  kb = document.createElement('div');
  kb.id = 'kb';
  kb.className = 'kb hidden';
  kb.innerHTML = `<div class="kb-head"><span class="kb-label"></span><span class="kb-text"></span></div><div class="kb-keys"></div>`;
  document.getElementById('app').appendChild(kb);
  kb.addEventListener('pointerdown', e => {
    const k = e.target.closest('[data-k]');
    e.preventDefault();
    if (!k) return;
    press(k.dataset.k);
  });
}

function render() {
  const letters = target.dataset.kb === 'code';
  const rows = letters ? ROWS.slice(1) : ROWS;
  const keys = rows.map((r, n) => {
    let row = [...r].map(c => {
      const ch = letters || /\d/.test(c) ? c : shift ? c : c.toLowerCase();
      return `<button data-k="${c}">${ch}</button>`;
    }).join('');
    if (n === rows.length - 1) {
      if (!letters) row = `<button data-k="shift" class="wide${shift ? ' on' : ''}">⇧</button>` + row;
      row += `<button data-k="back" class="wide">⌫</button>`;
    }
    return `<div class="kb-row">${row}</div>`;
  }).join('');
  const last = `<div class="kb-row">${letters ? '' : '<button data-k="space" class="space">space</button>'}<button data-k="done" class="done">${letters ? 'Join' : 'Done'}</button></div>`;
  kb.querySelector('.kb-keys').innerHTML = keys + last;
  kb.querySelector('.kb-label').textContent = target.dataset.kbLabel || '';
  kb.querySelector('.kb-text').textContent = target.value || ' ';
}

function press(k) {
  const max = +target.maxLength > 0 ? +target.maxLength : 20;
  let v = target.value;
  if (k === 'done') { close(); target.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); return; }
  if (k === 'shift') { shift = !shift; render(); return; }
  if (k === 'back') v = v.slice(0, -1);
  else if (k === 'space') { if (v.length < max && v && !v.endsWith(' ')) v += ' '; }
  else if (v.length < max) {
    const code = target.dataset.kb === 'code';
    v += code || /\d/.test(k) || shift ? k : k.toLowerCase();
    if (shift && !code) shift = false;
  }
  target.value = v;
  target.dispatchEvent(new Event('input', { bubbles: true }));
  if (!v && target.dataset.kb !== 'code') shift = true; // capital first letter
  render();
}

function open(input) {
  if (!kb) build();
  target = input;
  shift = target.dataset.kb !== 'code' && !target.value;
  render();
  kb.classList.remove('hidden');
}

function close() { kb?.classList.add('hidden'); }

/** Make these inputs use the sideways keyboard whenever the app is turned. */
export function setupKeyboard(inputs) {
  const sync = () => {
    for (const el of inputs) {
      // readOnly stops the phone's own keyboard from opening the wrong way round.
      el.readOnly = isRotated();
      el.setAttribute('inputmode', isRotated() ? 'none' : el.dataset.kb === 'code' ? 'text' : 'text');
    }
    if (!isRotated()) close();
  };
  for (const el of inputs) {
    el.addEventListener('pointerdown', e => { if (isRotated()) { e.preventDefault(); open(el); } });
    el.addEventListener('focus', () => { if (isRotated()) { el.blur(); open(el); } });
  }
  document.addEventListener('pointerdown', e => {
    if (kb && !kb.classList.contains('hidden') && !e.composedPath().includes(kb) && !inputs.includes(e.target)) close();
  });
  addEventListener('resize', sync);
  sync();
}

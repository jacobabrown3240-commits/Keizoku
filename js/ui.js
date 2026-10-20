// Shared UI helpers: html escaping, bottom sheets, toasts, haptics and celebration effects.

export function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

export function buzz(pattern = 15) {
  try { navigator.vibrate?.(pattern); } catch { /* not supported */ }
}

// Bottom sheet. `render(body, close)` fills the sheet; returns the close function.
export function openSheet(title, render) {
  const root = document.getElementById('sheet-root');
  root.innerHTML = `
    <div class="sheet-backdrop"></div>
    <section class="sheet" role="dialog" aria-modal="true" aria-label="${esc(title)}">
      <div class="sheet-grab"></div>
      <h2 class="sheet-title">${esc(title)}</h2>
      <div class="sheet-body"></div>
    </section>`;
  const close = () => {
    root.querySelector('.sheet')?.classList.add('closing');
    root.querySelector('.sheet-backdrop')?.classList.add('closing');
    setTimeout(() => (root.innerHTML = ''), 180);
  };
  root.querySelector('.sheet-backdrop').addEventListener('click', close);
  render(root.querySelector('.sheet-body'), close);
  return close;
}

export function toast(msg) {
  const fx = document.getElementById('fx-root');
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = msg;
  fx.appendChild(el);
  setTimeout(() => el.remove(), 2200);
}

export function floatXP(fromEl, text) {
  const r = fromEl.getBoundingClientRect();
  const el = document.createElement('div');
  el.className = 'xp-float';
  el.textContent = text;
  el.style.left = `${r.left + r.width / 2}px`;
  el.style.top = `${r.top}px`;
  document.getElementById('fx-root').appendChild(el);
  setTimeout(() => el.remove(), 900);
}

export function confetti(count = 80) {
  const fx = document.getElementById('fx-root');
  const colors = ['#58cc02', '#1cb0f6', '#ff9600', '#ff4b4b', '#ce82ff', '#ffc800'];
  for (let i = 0; i < count; i++) {
    const p = document.createElement('i');
    p.className = 'confetti';
    p.style.left = `${Math.random() * 100}vw`;
    p.style.background = colors[i % colors.length];
    p.style.setProperty('--dx', `${Math.random() * 200 - 100}px`);
    p.style.setProperty('--rot', `${Math.random() * 720 - 360}deg`);
    p.style.animationDelay = `${Math.random() * 0.3}s`;
    p.style.animationDuration = `${1.2 + Math.random() * 0.9}s`;
    fx.appendChild(p);
    setTimeout(() => p.remove(), 2600);
  }
}

// Full-screen celebration card, like a lesson-complete screen.
export function celebrate({ emoji, title, subtitle }) {
  const fx = document.getElementById('fx-root');
  const el = document.createElement('div');
  el.className = 'celebrate';
  el.innerHTML = `
    <div class="celebrate-card">
      <div class="celebrate-emoji">${esc(emoji)}</div>
      <h2>${esc(title)}</h2>
      <p>${esc(subtitle)}</p>
      <button class="btn btn-primary">Continue</button>
    </div>`;
  el.querySelector('button').addEventListener('click', () => el.remove());
  fx.appendChild(el);
  confetti();
  buzz([20, 60, 20, 60, 40]);
}

// SVG progress ring.
export function ring(ratio, size = 64, stroke = 8, color = 'var(--green)') {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return `
    <svg class="ring" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
      <circle cx="${size / 2}" cy="${size / 2}" r="${r}" stroke="var(--track)" stroke-width="${stroke}" fill="none"/>
      <circle cx="${size / 2}" cy="${size / 2}" r="${r}" stroke="${color}" stroke-width="${stroke}" fill="none"
        stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - ratio)}"
        transform="rotate(-90 ${size / 2} ${size / 2})"/>
    </svg>`;
}

// Draws the launcher icons and splash screens into the Android project.
// Run once with: node scripts/icons.cjs  (needs Playwright's Chromium)
const { chromium } = require('playwright');
const fs = require('fs');
const RES = 'android/app/src/main/res/';
const TEAL = '#0b5d63';
// A receipt with a torn bottom edge, drawn in a 108-unit box (the adaptive-icon grid).
const receipt = `
  <path d="M36 26h36a3 3 0 0 1 3 3v52l-4.5-4-4.5 4-4.5-4-4.5 4-4.5-4-4.5 4-4.5-4-4.5 4-4.5-4V29a3 3 0 0 1 3-3z" fill="#fff"/>
  <rect x="42" y="35" width="24" height="4" rx="2" fill="${TEAL}"/>
  <rect x="42" y="45" width="16" height="3" rx="1.5" fill="#9fb9bb"/><rect x="61" y="45" width="5" height="3" rx="1.5" fill="#9fb9bb"/>
  <rect x="42" y="52" width="14" height="3" rx="1.5" fill="#9fb9bb"/><rect x="61" y="52" width="5" height="3" rx="1.5" fill="#9fb9bb"/>
  <rect x="42" y="61" width="24" height="1.5" fill="#14161a"/>
  <rect x="42" y="65" width="11" height="4" rx="2" fill="#14161a"/><rect x="57" y="65" width="9" height="4" rx="2" fill="#14161a"/>`;
const svg = (shape) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 108 108" width="100%" height="100%">${shape}${receipt}</svg>`;
const icons = {
  square: svg(`<rect x="6" y="6" width="96" height="96" rx="22" fill="${TEAL}"/>`).replace('<path', '<g transform="translate(54 54) scale(1.25) translate(-54 -54)"><path').replace(/<\/svg>$/, '</g></svg>'),
  round: svg(`<circle cx="54" cy="54" r="48" fill="${TEAL}"/>`).replace('<path', '<g transform="translate(54 54) scale(1.2) translate(-54 -54)"><path').replace(/<\/svg>$/, '</g></svg>'),
  fg: svg(''),
};
const dens = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage();
  async function shot(markup, w, h, file, bg = 'transparent') {
    await p.setViewportSize({ width: w, height: h });
    await p.setContent(`<html><body style="margin:0;background:${bg};width:${w}px;height:${h}px;display:grid;place-items:center">${markup}</body></html>`);
    await p.screenshot({ path: RES + file, omitBackground: bg === 'transparent' });
  }
  for (const [d, s] of Object.entries(dens)) {
    await shot(`<div style="width:${48 * s}px;height:${48 * s}px">${icons.square}</div>`, 48 * s, 48 * s, `mipmap-${d}/ic_launcher.png`);
    await shot(`<div style="width:${48 * s}px;height:${48 * s}px">${icons.round}</div>`, 48 * s, 48 * s, `mipmap-${d}/ic_launcher_round.png`);
    await shot(`<div style="width:${108 * s}px;height:${108 * s}px">${icons.fg}</div>`, 108 * s, 108 * s, `mipmap-${d}/ic_launcher_foreground.png`);
  }
  for (const f of fs.readdirSync(RES)) {
    const file = `${f}/splash.png`;
    if (!fs.existsSync(RES + file)) continue;
    const buf = fs.readFileSync(RES + file);
    const w = buf.readUInt32BE(16), h = buf.readUInt32BE(20), s = Math.min(w, h) * 0.45;
    await shot(`<div style="width:${s}px;height:${s}px">${icons.fg}</div>`, w, h, file, TEAL);
  }
  await b.close();
  console.log('Icons and splash screens written');
})();

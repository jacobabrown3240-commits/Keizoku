// Copies the page, its PDF libraries and its fonts into www/ so Capacitor can bundle them
// into the Android app, which then works with no internet connection.
import { cpSync, rmSync, mkdirSync, writeFileSync } from 'node:fs';

const nm = 'node_modules/';
rmSync('www', { recursive: true, force: true });
mkdirSync('www/vendor', { recursive: true });
mkdirSync('www/fonts', { recursive: true });

cpSync('index.html', 'www/index.html');
cpSync(nm + 'jspdf/dist/jspdf.umd.min.js', 'www/vendor/jspdf.umd.min.js');
cpSync(nm + 'html2canvas/dist/html2canvas.min.js', 'www/vendor/html2canvas.min.js');

const fonts = [
  ['Inter', 400, 'inter/files/inter-latin-400-normal.woff2'],
  ['Inter', 500, 'inter/files/inter-latin-500-normal.woff2'],
  ['Inter', 600, 'inter/files/inter-latin-600-normal.woff2'],
  ['Inter', 700, 'inter/files/inter-latin-700-normal.woff2'],
  ['Libre Caslon Text', 400, 'libre-caslon-text/files/libre-caslon-text-latin-400-normal.woff2'],
  ['Libre Caslon Text', 700, 'libre-caslon-text/files/libre-caslon-text-latin-700-normal.woff2'],
];
let css = '';
for (const [family, weight, file] of fonts) {
  const name = file.split('/').pop();
  cpSync(nm + '@fontsource/' + file, 'www/fonts/' + name);
  css += `@font-face{font-family:"${family}";font-style:normal;font-weight:${weight};font-display:swap;src:url(${name}) format("woff2")}\n`;
}
writeFileSync('www/fonts/fonts.css', css);
console.log('Copied the page, PDF libraries and fonts to www/');

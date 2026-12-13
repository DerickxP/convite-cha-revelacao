/* Gera o cartão impresso do convite em realidade aumentada e o alvo que a câmera reconhece:
 *   assets/cartao-ar.png  ← ferramentas/cartao-ar.html (10 × 15 cm a 300 dpi)
 *   assets/alvo.mind      ← cartão compilado pelo MindAR (ferramentas/compilar-alvo.html)
 *
 * Precisa de: node 18+, Chromium (/usr/bin/chromium ou CHROMIUM=...) e playwright-core
 * (npm install playwright-core em qualquer pasta e aponte PLAYWRIGHT_CORE para
 * .../node_modules/playwright-core). Use ferramentas/gerar-cartao-ar.sh, que também gera o QR code.
 */
import { createRequire } from 'node:module';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PW = process.env.PLAYWRIGHT_CORE || path.join(os.homedir(), '.cache/convite-baby/convite-teste/node_modules/playwright-core');
const CHROMIUM = process.env.CHROMIUM || '/usr/bin/chromium';
const soCartao = process.argv.includes('--so-cartao');
const soAlvo = process.argv.includes('--so-alvo');

let chromium;
try {
  ({ chromium } = createRequire(import.meta.url)(PW));
} catch {
  console.error(`playwright-core não encontrado em ${PW}. Instale com "npm install playwright-core" e informe PLAYWRIGHT_CORE=.../node_modules/playwright-core`);
  process.exit(1);
}

// Servidor estático da pasta do projeto (a página do cartão lê config.js e as imagens)
const tipos = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png',
  '.webp': 'image/webp', '.svg': 'image/svg+xml', '.mp3': 'audio/mpeg', '.json': 'application/json', '.mind': 'application/octet-stream',
};
const servidor = http.createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (p.endsWith('/')) p += 'index.html';
  const f = path.join(raiz, p);
  if (!f.startsWith(raiz) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': tipos[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
  fs.createReadStream(f).pipe(res);
});
await new Promise((ok) => servidor.listen(0, '127.0.0.1', ok));
const base = `http://127.0.0.1:${servidor.address().port}`;

const navegador = await chromium.launch({
  executablePath: CHROMIUM,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
try {
  if (!soAlvo) {
    const p = await navegador.newPage({ viewport: { width: 1181, height: 1772 }, deviceScaleFactor: 1 });
    await p.goto(base + '/ferramentas/cartao-ar.html', { waitUntil: 'networkidle' });
    await p.evaluate(() => document.fonts.ready);
    await p.waitForTimeout(500);
    await p.screenshot({ path: path.join(raiz, 'assets/cartao-ar.png') });
    console.log('✓ assets/cartao-ar.png (1181 × 1772 px, 10 × 15 cm a 300 dpi)');
  }
  if (!soCartao) {
    const p = await navegador.newPage();
    p.on('console', (m) => { if (m.type() === 'error') console.error('[navegador]', m.text()); });
    p.on('pageerror', (e) => console.error('[navegador]', e.message));
    await p.goto(base + '/ferramentas/compilar-alvo.html', { waitUntil: 'networkidle' });
    console.log('Compilando o alvo (pode levar alguns minutos)…');
    const t0 = Date.now();
    const { base64, info } = await p.evaluate(() => window.compilarBase64('../assets/cartao-ar.png?' + Date.now()));
    const buf = Buffer.from(base64, 'base64');
    fs.writeFileSync(path.join(raiz, 'assets/alvo.mind'), buf);
    console.log(`✓ assets/alvo.mind (${(buf.length / 1024).toFixed(0)} KB em ${((Date.now() - t0) / 1000).toFixed(0)} s) · pontos: ${JSON.stringify(info)}`);
  }
} finally {
  await navegador.close();
  servidor.close();
}

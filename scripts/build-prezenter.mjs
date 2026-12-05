// Builds public/prezenter.html (one printable page) from docs/prezenter.md,
// with a QR code of the pitch link. Run: npm run prezenter
import { readFile, writeFile } from 'node:fs/promises';
import QRCode from 'qrcode';
import { marked } from 'marked';

const LINK = 'https://kot-chowaniec.netlify.app/?pokaz';
const md = await readFile(new URL('../docs/prezenter.md', import.meta.url), 'utf8');
const qr = await QRCode.toString(LINK, { type: 'svg', margin: 1, color: { dark: '#1d1640', light: '#ffffff' } });
const body = marked.parse(md, { breaks: true });

const html = `<!DOCTYPE html>
<html lang="pl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Kot AR – ściąga dla prezentera</title>
<style>
  :root{--ink:#1d1640;--accent:#ff9a3d;--muted:#5b5677}
  *{box-sizing:border-box}
  body{margin:0;font:15px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI",Inter,system-ui,sans-serif;color:var(--ink);background:#f6f3ff}
  main{max-width:820px;margin:0 auto;padding:28px 22px 40px;background:#fff;min-height:100vh}
  .top{display:flex;gap:22px;align-items:center;justify-content:space-between;border-bottom:2px solid #eee7ff;padding-bottom:14px;margin-bottom:8px}
  .qr{width:132px;flex:none;text-align:center;font-size:11px;color:var(--muted)}
  .qr svg{width:132px;height:132px;display:block}
  h1{font-size:24px;margin:0 0 6px}
  h2{font-size:17px;margin:22px 0 6px;color:var(--ink);border-left:4px solid var(--accent);padding-left:8px}
  a{color:#5b3fd1;word-break:break-all}
  table{border-collapse:collapse;width:100%;font-size:14px}
  th,td{border-bottom:1px solid #eee;padding:5px 6px;text-align:left;vertical-align:top}
  ul,ol{padding-left:22px} li{margin:3px 0}
  code{background:#f2efff;padding:1px 4px;border-radius:4px}
  @media print{body{background:#fff}main{padding:0;min-height:0}h2{break-after:avoid}table,li{break-inside:avoid}}
</style>
</head>
<body><main>
<div class="top"><div class="intro">${body.split('<h2')[0]}</div><div class="qr">${qr}<div>zeskanuj aparatem</div></div></div>
${'<h2' + body.split('<h2').slice(1).join('<h2')}
</main></body></html>
`;
await writeFile(new URL('../public/prezenter.html', import.meta.url), html);
console.log('public/prezenter.html written');

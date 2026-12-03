// Teste da extensão com um volante simulado da CAIXA. Uso: node extensao/teste/teste-extensao.cjs
const { chromium } = require('playwright');
const fs = require('fs'), os = require('os'), path = require('path');
const EXT = path.resolve(__dirname, '..');
const MOCK = fs.readFileSync(path.join(__dirname, 'volante-simulado.html'), 'utf8');
const JOGOS = [[1,2,3,4,5,6,7,8,9,10,11,12,13,14,15],[25,24,23,22,21,20,19,18,17,16,15,14,13,12,11,10],[1,3,5,7,9,11,13,15,17,19,21,23,25,2,4,6,8,10],[1,1,2]];

async function rodar(limite) {
  const ctx = await chromium.launchPersistentContext(fs.mkdtempSync(path.join(os.tmpdir(), 'nt-')), {
    headless: true, channel: 'chromium', timeout: 30000,
    args: [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`],
  });
  await ctx.route('https://www.loteriasonline.caixa.gov.br/**', (r) => r.fulfill({ contentType: 'text/html', body: MOCK }));
  await ctx.route('http://localhost:4999/**', (r) => r.fulfill({ contentType: 'text/html', body: '<html><body>app</body></html>' }));
  const app = await ctx.newPage();
  await app.goto('http://localhost:4999/');
  const resp = await app.evaluate((j) => new Promise((ok) => {
    addEventListener('message', (e) => { if (e.data.origem === 'nova-tanabi-extensao' && e.data.tipo === 'recebido') ok(e.data); });
    setTimeout(() => ok(null), 3000);
    postMessage({ origem: 'nova-tanabi-app', tipo: 'enviar', jogos: j }, location.origin);
  }), JOGOS);
  if (!resp || resp.qtd !== 3 || resp.recusados !== 1) throw new Error('ponte: ' + JSON.stringify(resp));
  const p = await ctx.newPage();
  await p.goto(`https://www.loteriasonline.caixa.gov.br/silce-web/?lim=${limite}#/lotofacil`);
  await p.waitForTimeout(1000);
  const box = await p.locator('#nova-tanabi-painel').boundingBox();
  await p.mouse.click(box.x + 60, box.y + box.height - 62); // botão "Colocar no carrinho"
  await p.waitForTimeout(8000);
  const carrinho = JSON.parse((await p.textContent('#carrinho')) || '[]');
  await ctx.close();
  return carrinho;
}

(async () => {
  const todos = await rodar(99);
  const esperado = JOGOS.slice(0, 3).map((j) => [...j].sort((a, b) => a - b));
  if (JSON.stringify(todos) !== JSON.stringify(esperado)) throw new Error('carrinho: ' + JSON.stringify(todos));
  const limitado = await rodar(2);
  if (limitado.length !== 2) throw new Error('limite: ' + JSON.stringify(limitado));
  console.log('ok: 3 jogos no carrinho; parou no aviso de limite');
})().catch((e) => { console.error('FALHOU', e.message); process.exit(1); });

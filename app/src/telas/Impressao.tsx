import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { pdfVolantes } from '../pdf';
import { emVolantes, L3250, lerLayout, marcasDoVolante, paraImpressora, PADRAO, salvarLayout, type LayoutVolante } from '../volante';

const TODAS = Array.from({ length: 25 }, (_, i) => i + 1);

/** Folhas que vão para a impressora: uma página por volante, no tamanho exato do volante. */
function Folhas({ L, volantes, contorno }: { L: LayoutVolante; volantes: number[][][]; contorno: boolean }) {
  return createPortal(
    <div className="imprimir-area">
      <style>{`@page{size:${L.largura}mm ${L.altura}mm;margin:0}`}</style>
      {volantes.map((v, i) => (
        <div key={i} className="folha" style={{ width: `${L.largura}mm`, height: `${L.altura}mm`, outline: contorno ? '0.2mm solid #000' : 'none' }}>
          {paraImpressora(L, marcasDoVolante(L, v)).map((m, k) => <i key={k} style={{ left: `${m.x}mm`, top: `${m.y}mm`, width: `${m.l}mm`, height: `${m.a}mm` }} />)}
        </div>
      ))}
    </div>,
    document.body,
  );
}

/** Desenho do volante na tela, para conferir o ajuste antes de gastar volante. */
function Previa({ L, jogos }: { L: LayoutVolante; jogos: number[][] }) {
  return (
    <svg viewBox={`0 0 ${L.largura} ${L.altura}`} className="previa" role="img" aria-label="Prévia do volante com as marcas">
      <rect x="0" y="0" width={L.largura} height={L.altura} rx="2" fill="#fff" stroke="#999" strokeWidth="0.4" />
      {jogos.map((_, j) => TODAS.map((d) => {
        const m = marcasDoVolante(L, [[d]])[0];
        const dx = j * L.jogoX, dy = j * L.jogoY;
        return <rect key={`${j}-${d}`} x={m.x + dx} y={m.y + dy} width={m.l} height={m.a} fill="none" stroke="#c9b6dd" strokeWidth="0.3" />;
      }))}
      {marcasDoVolante(L, jogos).map((m, k) => <rect key={k} x={m.x} y={m.y} width={m.l} height={m.a} fill="#2a0a45" />)}
    </svg>
  );
}

const CAMPOS: { k: keyof LayoutVolante; nome: string; passo?: number }[] = [
  { k: 'ajusteX', nome: 'Ajuste fino → direita (mm)', passo: 0.5 },
  { k: 'ajusteY', nome: 'Ajuste fino ↓ para baixo (mm)', passo: 0.5 },
  { k: 'largura', nome: 'Largura do volante (mm)' },
  { k: 'altura', nome: 'Altura do volante (mm)' },
  { k: 'jogosPorVolante', nome: 'Jogos por volante', passo: 1 },
  { k: 'x01', nome: 'Dezena 01: distância da esquerda (mm)' },
  { k: 'y01', nome: 'Dezena 01: distância do topo (mm)' },
  { k: 'passoX', nome: 'Entre colunas (mm, negativo = para a esquerda)' },
  { k: 'passoY', nome: 'Entre linhas (mm)' },
  { k: 'jogoX', nome: 'Próximo jogo: anda para o lado (mm)' },
  { k: 'jogoY', nome: 'Próximo jogo: anda para baixo (mm)' },
  { k: 'marcaL', nome: 'Marca: largura (mm)' },
  { k: 'marcaA', nome: 'Marca: altura (mm)' },
];

export function Impressao({ jogos, info = [] }: { jogos: number[][]; info?: string[] }) {
  const [L, setL] = useState<LayoutVolante>(lerLayout);
  const [ajustar, setAjustar] = useState(false);
  const [imprimir, setImprimir] = useState<{ volantes: number[][][]; contorno: boolean } | null>(null);
  const volantes = emVolantes(L, jogos);
  // imprimir em partes (do volante X ao Y): ajuda quando a impressora só puxa poucos volantes por vez ou embolou
  const [de, setDe] = useState('1');
  const [ate, setAte] = useState('');
  const ini = Math.min(Math.max(1, parseInt(de, 10) || 1), volantes.length || 1);
  const fimV = Math.min(Math.max(ini, parseInt(ate, 10) || volantes.length), volantes.length);
  const parte = volantes.slice(ini - 1, fimV);
  const muda = (k: keyof LayoutVolante, v: unknown) => setL((o) => { const n = { ...o, [k]: v }; salvarLayout(n); return n; });

  useEffect(() => {
    if (!imprimir) return;
    const fim = () => setImprimir(null);
    addEventListener('afterprint', fim);
    const t = setTimeout(() => print(), 50);
    return () => { clearTimeout(t); removeEventListener('afterprint', fim); };
  }, [imprimir]);

  const baixarPdf = (vs: number[][][], nome: string) => {
    const url = URL.createObjectURL(pdfVolantes(L.largura, L.altura, vs.map((v) => paraImpressora(L, marcasDoVolante(L, v)))));
    const a = document.createElement('a'); a.href = url; a.download = nome; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  };
  const baixarTxt = () => {
    const p2 = (d: number) => String(d).padStart(2, '0');
    const linhas = [`// Nova Tanabi Premium - Estudos para Lotofacil`, ...info, `// ${parte.flat().length} jogos em ${parte.length} volantes (volantes ${ini} a ${fimV}) - ${new Date().toLocaleString('pt-BR')}`, ''];
    parte.forEach((v, i) => v.forEach((j, k) => linhas.push(`Volante ${ini + i} - Jogo ${k + 1}: ${j.map(p2).join(' ')}`)));
    linhas.push('', 'App independente, nao oficial da CAIXA. Confira sempre o bilhete impresso pelo terminal.');
    const url = URL.createObjectURL(new Blob([linhas.join('\r\n')], { type: 'text/plain;charset=utf-8' }));
    const a = document.createElement('a'); a.href = url; a.download = `jogos-volantes-${ini}-a-${fimV}.txt`; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  };
  const teste = () => setImprimir({ volantes: [Array.from({ length: Math.max(1, Math.floor(L.jogosPorVolante)) }, () => TODAS)], contorno: true });

  return (
    <div className="card">
      <div className="row">
        <span><b>{jogos.length.toLocaleString('pt-BR')}</b> jogos = <b>{volantes.length.toLocaleString('pt-BR')}</b> volantes de {L.jogosPorVolante} jogos</span>
      </div>
      <div className="row" style={{ marginTop: 10 }}>
        <label className="aviso">Do volante <input className="num" type="number" inputMode="numeric" min={1} max={volantes.length} value={de} onChange={(e) => setDe(e.target.value)} /></label>
        <label className="aviso">ao <input className="num" type="number" inputMode="numeric" min={1} max={volantes.length} placeholder={String(volantes.length)} value={ate} onChange={(e) => setAte(e.target.value)} /></label>
      </div>
      <div className="row" style={{ marginTop: 10 }}>
        <button className="btn" disabled={!parte.length} onClick={() => setImprimir({ volantes: parte, contorno: false })}>Imprimir {parte.length === volantes.length ? 'nos volantes' : `volantes ${ini} a ${fimV}`}</button>
        <button className="btn alt" disabled={!parte.length} onClick={baixarTxt}>Baixar jogos (.txt)</button>
        <button className="btn alt" disabled={!parte.length} onClick={() => baixarPdf(parte, `volantes-${ini}-a-${fimV}.pdf`)}>Baixar PDF para imprimir</button>
        <button className="btn alt" onClick={() => setAjustar((a) => !a)} aria-expanded={ajustar}>Ajustar volante</button>
      </div>
      <p className="aviso">Dica: "Baixar PDF" gera o arquivo já ajustado; abra no leitor de PDF e imprima sempre com as mesmas configurações que deram certo no teste. Coloque os volantes oficiais na bandeja na mesma posição sempre. Na janela de impressão escolha a impressora, escala 100% e o tamanho de papel do volante ({L.largura} × {L.altura} mm).</p>
      {ajustar && (
        <div className="ajuste">
          <ol className="aviso">
            <li>Imprima o teste numa folha comum: sai o contorno do volante e todas as 25 marcas de cada jogo.</li>
            <li>Ponha um volante oficial por cima da folha, contra a luz, e veja se as marcas caem dentro dos quadrinhos.</li>
            <li>Corrija os números abaixo (a prévia muda na hora) e repita até acertar. O ajuste fica salvo neste aparelho.</li>
          </ol>
          <div className="row" style={{ marginBottom: 10 }}>
            <button className="btn alt" onClick={teste}>Imprimir teste</button>
            <button className="btn alt" onClick={() => baixarPdf([Array.from({ length: Math.max(1, Math.floor(L.jogosPorVolante)) }, () => TODAS)], 'teste-volante.pdf')}>Baixar PDF de teste</button>
            <button className="btn alt" onClick={() => { setL({ ...PADRAO }); salvarLayout(PADRAO); }}>Voltar ao padrão</button>
            <button className="btn alt" onClick={() => { setL({ ...L3250 }); salvarLayout(L3250); }}>Usar ajuste da Epson L3250 (loja)</button>
          </div>
          <div className="ajuste-grade">
            <div className="campos">
              <label>Ordem das dezenas
                <select value={L.ordem} onChange={(e) => muda('ordem', e.target.value)}>
                  <option value="linhas">01 a 05 na primeira linha</option>
                  <option value="colunas">Em colunas, 01 a 05 descendo (volante atual)</option>
                </select>
              </label>
              <label className="check"><input type="checkbox" checked={L.girar} onChange={(e) => muda('girar', e.target.checked)} /> O volante entra na impressora de cabeça para baixo (rodapé "loterias CAIXA" entra primeiro)</label>
              <label>Escala que a impressora usa (%): 100 = tamanho real; se as marcas saem menores, ponha o valor medido (ex.: 93,5)
                <input type="number" inputMode="decimal" step={0.1} value={L.escala}
                  onChange={(e) => { const v = parseFloat(e.target.value.replace(',', '.')); if (Number.isFinite(v) && v > 50 && v <= 150) muda('escala', v); }} />
              </label>
              {CAMPOS.map((c) => (
                <label key={c.k}>{c.nome}
                  <input type="number" inputMode="decimal" step={c.passo ?? 0.1} value={L[c.k] as number}
                    onChange={(e) => { const v = parseFloat(e.target.value.replace(',', '.')); if (Number.isFinite(v)) muda(c.k, v); }} />
                </label>
              ))}
              <label className="check"><input type="checkbox" checked={L.extra} onChange={(e) => muda('extra', e.target.checked)} /> Marcar também "quantos números" (o app marca 15, 16... conforme o tamanho do jogo)</label>
              {L.extra && <>
                <label>Quadrinho 15: distância da esquerda (mm)<input type="number" step={0.1} value={L.extraX} onChange={(e) => muda('extraX', parseFloat(e.target.value) || 0)} /></label>
                <label>Quadrinho 15: distância do topo (mm)<input type="number" step={0.1} value={L.extraY} onChange={(e) => muda('extraY', parseFloat(e.target.value) || 0)} /></label>
                <label>Do quadrinho 15 até o 16 (mm)<input type="number" step={0.1} value={L.extraPasso} onChange={(e) => muda('extraPasso', parseFloat(e.target.value) || 0)} /></label>
              </>}
            </div>
            <Previa L={L} jogos={(volantes[0] ?? [])} />
          </div>
        </div>
      )}
      {imprimir && <Folhas L={L} volantes={imprimir.volantes} contorno={imprimir.contorno} />}
    </div>
  );
}

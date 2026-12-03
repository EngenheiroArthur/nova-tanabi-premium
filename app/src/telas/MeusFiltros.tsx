// Meus filtros: o jogador corta a lista com regras simples que ele mesmo escolhe.
// Fica separado das Pedras Preciosas (que são do app, secretas e comandadas pelos Reis).
import { useEffect, useMemo, useState } from 'react';
import { api } from '../api';
import { CAMPOS, passa, type CampoFiltro, type MeusFiltrosCfg } from '../aposta';

export function MeusFiltros({ jogos, aplicar }: { jogos: number[][]; aplicar: (l: number[][]) => void }) {
  const [cfg, setCfg] = useState<MeusFiltrosCfg>({});
  const [ultimo, setUltimo] = useState<number[]>([]);
  useEffect(() => { api.painel().then((g) => setUltimo(g.ultimo.dezenas)).catch(() => {}); }, []);
  const passam = useMemo(() => (Object.keys(cfg).length ? jogos.filter((j) => passa(j, cfg, ultimo)) : jogos), [jogos, cfg, ultimo]);
  const liga = (c: CampoFiltro, on: boolean, padrao: [number, number]) => setCfg((o) => { const n = { ...o }; if (on) n[c] = padrao; else delete n[c]; return n; });
  const muda = (c: CampoFiltro, i: 0 | 1, v: number) => setCfg((o) => { const r = [...(o[c] ?? [0, 0])] as [number, number]; r[i] = v; return { ...o, [c]: r }; });
  const ativos = Object.keys(cfg).length;
  return (
    <details className="meus-filtros" open>
      <summary>🛠️ Meus filtros <small>(suas próprias regras, separadas das Pedras)</small></summary>
      <p className="aviso">Corte a lista com regras simples que você escolhe. Isso não mexe nas Pedras Preciosas nem nos Reis: é um corte a mais, só seu.</p>
      {CAMPOS.map((c) => {
        const r = cfg[c.id];
        return (
          <div key={c.id} className={`mf-linha${r ? ' on' : ''}`}>
            <label className="check"><input type="checkbox" checked={!!r} onChange={(e) => liga(c.id, e.target.checked, c.padrao)} /> <span><b>{c.nome}</b><small>{c.ajuda}</small></span></label>
            {r && <div className="mf-faixa">de <input type="number" min={c.min} max={c.max} value={r[0]} onChange={(e) => muda(c.id, 0, Number(e.target.value))} aria-label={`${c.nome} mínimo`} /> até <input type="number" min={c.min} max={c.max} value={r[1]} onChange={(e) => muda(c.id, 1, Number(e.target.value))} aria-label={`${c.nome} máximo`} /></div>}
          </div>
        );
      })}
      <div className="row" style={{ marginTop: 8 }}>
        <span>{ativos ? <>Passam <b>{passam.length.toLocaleString('pt-BR')}</b> de {jogos.length.toLocaleString('pt-BR')} jogos</> : 'Ligue uma regra para ver quantos jogos passam.'}</span>
        <button className="btn" disabled={!ativos || !passam.length || passam.length === jogos.length} onClick={() => aplicar(passam)}>Aplicar meus filtros</button>
      </div>
      {ativos > 0 && passam.length === 0 && <p className="erro">Nenhum jogo passa com essas regras. Amplie as faixas.</p>}
    </details>
  );
}

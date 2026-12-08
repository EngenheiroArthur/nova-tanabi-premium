// Conferir as apostas da tela contra um resultado oficial (ou, para quem tem pressa, contra dezenas digitadas).
import { useEffect, useState } from 'react';
import { api, type Premio } from '../api';
import { conferirApostas, PREMIO_FIXO, reais } from '../aposta';
import { Mini, p2 } from '../comum';

type Sorteio = { concurso: number; data: string; dezenas: number[] };
const FAIXAS = [15, 14, 13, 12, 11];

/** Lê "01 02 03…" (com espaço, vírgula, traço) e devolve as dezenas, ou um aviso do que falta. */
export function lerDezenas(t: string): { dezenas: number[] } | { erro: string } {
  const ns = (t.match(/\d+/g) ?? []).map(Number);
  if (ns.some((n) => n < 1 || n > 25)) return { erro: 'Use só dezenas de 01 a 25.' };
  const unicas = [...new Set(ns)].sort((a, b) => a - b);
  if (unicas.length !== ns.length) return { erro: 'Tem dezena repetida.' };
  if (unicas.length !== 15) return { erro: `Digite 15 dezenas (você digitou ${unicas.length}).` };
  return { dezenas: unicas };
}

export function Conferir({ jogos }: { jogos: number[][] }) {
  const [sorteios, setSorteios] = useState<Sorteio[] | null>(null);
  const [premio, setPremio] = useState<Premio | null>(null);
  const [escolhido, setEscolhido] = useState(0);
  const [erro, setErro] = useState('');
  const [digitado, setDigitado] = useState('');
  const [manual, setManual] = useState<number[] | null>(null);
  const [erroManual, setErroManual] = useState('');

  useEffect(() => {
    api.historico(30).then((h) => { const l = [...h].reverse(); setSorteios(l); setEscolhido(l[0]?.concurso ?? 0); }).catch((e) => setErro((e as Error).message));
    api.painel().then((g) => setPremio(g.premio ?? null)).catch(() => {});
  }, []);

  const s = sorteios?.find((x) => x.concurso === escolhido);
  const c = s ? conferirApostas(jogos, s.dezenas) : null;
  // prêmio de cada faixa: 11 a 13 são fixos; 14 e 15 só quando o app tem o rateio daquele concurso
  const rateio = premio && s && premio.concurso === s.concurso ? premio : null;
  const valor = (a: number): number | null => { const f = rateio?.faixas.find((x) => x.acertos === a); if (f) return f.premio; return PREMIO_FIXO[a] ?? null; };
  const semValor = c ? FAIXAS.filter((a) => c.faixas[a] > 0 && valor(a) === null) : [];
  const ganho = c ? FAIXAS.reduce((t, a) => t + c.faixas[a] * (valor(a) ?? 0), 0) : 0;

  const conferirManual = () => {
    const r = lerDezenas(digitado);
    if ('erro' in r) { setErroManual(r.erro); setManual(null); } else { setErroManual(''); setManual(r.dezenas); }
  };
  const cm = manual ? conferirApostas(jogos, manual) : null;

  return (
    <div className="conferir">
      <h3>✅ Conferir estas apostas</h3>
      {erro && <p className="erro">{erro}</p>}
      {!sorteios && !erro && <p className="aviso">Carregando os resultados…</p>}
      {sorteios && <>
        <div className="row">
          <span>Concurso</span>
          <select value={escolhido} onChange={(e) => setEscolhido(Number(e.target.value))} aria-label="Concurso para conferir">
            {sorteios.map((x) => <option key={x.concurso} value={x.concurso}>{x.concurso}{x.data ? ` (${x.data})` : ''}</option>)}
          </select>
        </div>
        {s && c && <>
          <div className="balls conf-res">{s.dezenas.map((d) => <span key={d} className="ball sorteada">{p2(d)}</span>)}</div>
          <table className="premio-faixas conf-tab">
            <thead><tr><th>Pontos</th><th>Apostas</th><th>Prêmio de cada</th></tr></thead>
            <tbody>{FAIXAS.map((a) => { const v = valor(a); return (
              <tr key={a} className={a >= 14 && c.faixas[a] ? 'destaque' : undefined}><td>{a} pontos</td><td>{c.faixas[a].toLocaleString('pt-BR')}</td><td>{v === null ? 'não disponível' : v === 0 ? '–' : reais(v)}</td></tr>
            ); })}</tbody>
          </table>
          <div className="conf-resumo">
            <div><small>Apostas</small><b>{jogos.length.toLocaleString('pt-BR')}</b></div>
            <div><small>Gasto</small><b>{reais(c.gasto)}</b></div>
            <div><small>Prêmios</small><b>{reais(ganho)}</b></div>
            <div className={ganho - c.gasto >= 0 ? 'pos' : 'neg'}><small>Saldo</small><b>{reais(ganho - c.gasto)}</b></div>
          </div>
          {semValor.length > 0 && <p className="aviso">O valor de {semValor.join(' e ')} pontos deste concurso não está no app (só temos o rateio do último). Confira o valor no resultado da CAIXA; ele não entrou na soma.</p>}
          {jogos.length > 0 && <div className="conf-melhor"><small>Melhor aposta: <b>{c.acertos[c.melhor]} pontos</b></small><Mini nums={jogos[c.melhor]} on={s.dezenas} /></div>}
        </>}
      </>}

      <details className="conf-manual">
        <summary>Ainda não saiu aqui? Digite as 15 dezenas</summary>
        <p className="aviso"><b>Conferência não oficial.</b> A conta é feita só neste aparelho, nada é gravado nem enviado. Confirme sempre no resultado oficial da CAIXA.</p>
        <div className="row">
          <input value={digitado} onChange={(e) => setDigitado(e.target.value)} inputMode="numeric" placeholder="01 02 03 04 05 06 07 08 09 10 11 12 13 14 15" aria-label="15 dezenas sorteadas" />
          <button className="btn alt" onClick={conferirManual} disabled={!digitado.trim()}>Conferir</button>
        </div>
        {erroManual && <p className="erro">{erroManual}</p>}
        {cm && manual && <>
          <div className="sim-faixas">{FAIXAS.map((a) => <div key={a} className={a >= 14 && cm.faixas[a] ? 'destaque' : ''}><b>{cm.faixas[a].toLocaleString('pt-BR')}×</b><small>{a} pontos</small></div>)}</div>
          {jogos.length > 0 && <div className="conf-melhor"><small>Melhor aposta: <b>{cm.acertos[cm.melhor]} pontos</b></small><Mini nums={jogos[cm.melhor]} on={manual} /></div>}
          <small className="aviso">Sem valores de prêmio: eles só saem no resultado oficial.</small>
        </>}
      </details>
    </div>
  );
}

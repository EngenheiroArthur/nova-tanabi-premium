import { useState } from 'react';
import { api, temLogin, type RespostaJogos } from '../api';
import { Aviso, Mini, p2 } from '../comum';
import { sortear } from '../volante';
import { Impressao } from './Impressao';

type Estado = 0 | 1 | 2; // variável, fixa, fora
const MATRIZES = [
  { id: '15', nome: 'Todos os aprovados', premium: false },
  { id: '14', nome: 'Fechamento 14 pontos', premium: true },
  { id: 'colo', nome: 'Matriz fechada + filtros', premium: true },
] as const;

export function Jogos({ premium, irConta }: { premium: boolean; irConta: () => void }) {
  const [cartao, setCartao] = useState<Estado[]>(() => Array(25).fill(0));
  const [modo, setModo] = useState<Estado>(1);
  const [tol, setTol] = useState(1);
  const [matriz, setMatriz] = useState<'15' | '14' | 'colo'>('15');
  const [res, setRes] = useState<RespostaJogos | null>(null);
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState('');
  // jogos escolhidos para copiar/imprimir: todos (fechamento completo) ou só uma parte sorteada
  const [sel, setSel] = useState<number[][] | null>(null);
  const [qtd, setQtd] = useState('');
  const [sorteando, setSorteando] = useState(false);
  const fixas = cartao.flatMap((e, i) => (e === 1 ? [i + 1] : []));
  const fora = cartao.flatMap((e, i) => (e === 2 ? [i + 1] : []));
  const toque = (i: number) => setCartao((c) => c.map((e, j) => (j === i ? (e === modo ? 0 : modo) : e)));
  const gerar = async () => {
    setCarregando(true); setErro(''); setRes(null); setSel(null); setQtd('');
    try { const r = await api.jogos({ fixas, fora, tolerancia: tol, matriz, desligados: [] }); setRes(r); setSel(r.jogos); } catch (e) { setErro((e as Error).message); }
    setCarregando(false);
  };
  const n = parseInt(qtd, 10);
  const maxQ = res ? Math.min(res.total - 1, 20000) : 0;
  const qtdOk = !!res && Number.isInteger(n) && n >= 1 && n <= maxQ;
  const cortar = async () => {
    if (!res || !qtdOk) return;
    setErro('');
    // lista completa no aparelho: sorteia aqui mesmo; lista grande demais: o servidor sorteia entre todos os aprovados
    if (!res.truncado) { setSel(sortear(res.jogos, n)); return; }
    setSorteando(true);
    try { setSel((await api.jogos({ fixas, fora, tolerancia: tol, matriz, desligados: [], quantidade: n })).jogos); } catch (e) { setErro((e as Error).message); }
    setSorteando(false);
  };
  const lista = sel ?? res?.jogos ?? [];
  const parcial = !!res && lista.length < res.total;
  const copiar = () => navigator.clipboard.writeText(lista.map((j) => j.map(p2).join(' ')).join('\n'));
  return (
    <>
      <h1>Gerar jogos</h1>
      <p className="sub">Marque as fixas e as que ficam fora. O servidor monta as combinações e aplica os filtros exclusivos.</p>
      <div className="card">
        <div className="seg" role="group" aria-label="O toque marca" style={{ marginBottom: 12 }}>
          <button aria-pressed={modo === 1} onClick={() => setModo(1)}>Fixa</button>
          <button aria-pressed={modo === 2} onClick={() => setModo(2)}>Fora</button>
          <button aria-pressed={modo === 0} onClick={() => setModo(0)}>Limpar</button>
        </div>
        <div className="balls">{cartao.map((e, i) => <button key={i} className={`ball ${e === 1 ? 'fixa' : e === 2 ? 'fora' : ''}`} aria-pressed={e !== 0} onClick={() => toque(i)}>{p2(i + 1)}</button>)}</div>
        <p className="aviso">{fixas.length} fixas · {fora.length} fora · {25 - fixas.length - fora.length} variáveis</p>
      </div>
      <div className="card">
        <div className="row" style={{ marginBottom: 10 }}>
          <span>Filtros que podem falhar</span>
          <div className="seg">{[0, 1, 2, 3].map((t) => <button key={t} aria-pressed={tol === t} onClick={() => setTol(t)}>{t}</button>)}</div>
        </div>
        <div className="row">
          {MATRIZES.map((m) => (
            <button key={m.id} className={`btn ${matriz === m.id ? '' : 'alt'}`} disabled={m.premium && !premium} onClick={() => setMatriz(m.id)}>
              {m.nome}{m.premium && !premium ? ' · Premium' : ''}
            </button>
          ))}
        </div>
        <div className="row" style={{ marginTop: 14 }}>
          {temLogin() ? <button className="btn" onClick={gerar} disabled={carregando}>{carregando ? 'Calculando…' : 'Gerar jogos'}</button>
            : <button className="btn" onClick={irConta}>Entre para gerar jogos</button>}
        </div>
        {erro && <p className="erro">{erro}</p>}
      </div>
      {res && (
        <div className="card">
          <div className="row"><span className="big">{res.total.toLocaleString('pt-BR')}</span><span className="aviso">jogos aprovados{res.truncado && !parcial ? `, mostrando ${res.jogos.length.toLocaleString('pt-BR')}` : ''}</span></div>
          {res.total === 0 && <p className="aviso">Nenhum jogo passou em todos os filtros. Aumente os filtros que podem falhar ou mude as fixas e as que ficam fora.</p>}
          {!res.premium && res.truncado && <p className="aviso">No plano grátis você recebe 15 jogos sorteados entre os aprovados. <button className="btn alt" onClick={irConta}>Ver o Premium</button></p>}
          {res.premium && res.total > 1 && (
            <div className="cortar">
              <b>Quantos jogos vai apostar?</b>
              <div className="row">
                <input type="number" inputMode="numeric" min={1} max={maxQ} placeholder={`ex.: ${Math.max(1, Math.min(maxQ, Math.round(res.total * 0.8)))}`} value={qtd} onChange={(e) => setQtd(e.target.value)} aria-label="Quantidade de jogos para sortear" />
                <button className="btn" disabled={!qtdOk || sorteando} onClick={cortar}>{sorteando ? 'Sorteando…' : 'Sortear'}</button>
                <button className="btn alt" disabled={!parcial} onClick={() => { setSel(res.jogos); setQtd(''); }}>Fechamento completo</button>
              </div>
              {Number.isInteger(n) && n > maxQ && <p className="erro">Escolha de 1 a {maxQ.toLocaleString('pt-BR')} jogos.</p>}
              <p className="aviso">{parcial ? `Ficaram ${lista.length.toLocaleString('pt-BR')} jogos sorteados ao acaso entre os ${res.total.toLocaleString('pt-BR')} aprovados. Toque em Sortear de novo para outro sorteio.` : res.truncado ? `Para imprimir tudo, o limite é ${res.jogos.length.toLocaleString('pt-BR')} jogos por vez.` : 'Usando o fechamento completo.'}</p>
            </div>
          )}
          {lista.length > 0 && <div className="row" style={{ marginTop: 8 }}><span className="aviso">{lista.length.toLocaleString('pt-BR')} jogos escolhidos</span><button className="btn alt" onClick={copiar}>Copiar</button></div>}
          <div className="jogos">{lista.slice(0, 500).map((j, i) => <Mini key={i} nums={j} fx={fixas} />)}</div>
          {lista.length > 500 && <p className="aviso">Mostrando os 500 primeiros na tela; copiar e imprimir usam todos.</p>}
        </div>
      )}
      {res && lista.length > 0 && <Impressao jogos={lista} />}
      <Aviso />
    </>
  );
}

import { useState } from 'react';
import { api, temLogin, type RespostaJogos } from '../api';
import { Aviso, Mini, p2 } from '../comum';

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
  const fixas = cartao.flatMap((e, i) => (e === 1 ? [i + 1] : []));
  const fora = cartao.flatMap((e, i) => (e === 2 ? [i + 1] : []));
  const toque = (i: number) => setCartao((c) => c.map((e, j) => (j === i ? (e === modo ? 0 : modo) : e)));
  const gerar = async () => {
    setCarregando(true); setErro(''); setRes(null);
    try { setRes(await api.jogos({ fixas, fora, tolerancia: tol, matriz, desligados: [] })); } catch (e) { setErro((e as Error).message); }
    setCarregando(false);
  };
  const copiar = () => res && navigator.clipboard.writeText(res.jogos.map((j) => j.map(p2).join(' ')).join('\n'));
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
          <div className="row"><span className="big">{res.total.toLocaleString('pt-BR')}</span><span className="aviso">jogos aprovados{res.truncado ? `, mostrando ${res.jogos.length}` : ''}</span>{res.total > 0 && <button className="btn alt" onClick={copiar}>Copiar</button>}</div>
          {res.total === 0 && <p className="aviso">Nenhum jogo passou em todos os filtros. Aumente os filtros que podem falhar ou mude as fixas e as que ficam fora.</p>}
          {!res.premium && res.truncado && <p className="aviso">No plano grátis você recebe 15 jogos sorteados entre os aprovados. <button className="btn alt" onClick={irConta}>Ver o Premium</button></p>}
          <div className="jogos">{res.jogos.map((j, i) => <Mini key={i} nums={j} fx={fixas} />)}</div>
        </div>
      )}
      <Aviso />
    </>
  );
}

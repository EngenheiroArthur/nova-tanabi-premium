import { useEffect, useState } from 'react';
import { api, type Painel } from '../api';
import { Mini, p2 } from '../comum';

export function Estudos() {
  const [p, setP] = useState<Painel | null>(null);
  const [janela, setJanela] = useState<number | 'todos'>(15);
  const [erro, setErro] = useState('');
  useEffect(() => { api.estudos(janela).then(setP).catch((e) => setErro(e.message)); }, [janela]);
  if (erro) return <p className="erro">{erro}</p>;
  if (!p) return <p className="sub">Carregando…</p>;
  return (
    <>
      <h1>Estudos das dezenas</h1>
      <p className="sub">Até o concurso {p.concurso}. Grátis para todos.</p>
      <div className="grid" style={{ marginBottom: 14 }}>
        <div className="card" style={{ margin: 0 }}><small className="aviso">Ciclo das dezenas nº {p.ciclo.numero}</small><div>{p.ciclo.fechouAgora ? <b>Fechou neste concurso</b> : <>Faltam <Mini nums={p.ciclo.faltam} on={p.ciclo.faltam} /></>}</div><small className="aviso">{p.ciclo.concursos} concursos no ciclo</small></div>
        <div className="card" style={{ margin: 0 }}><small className="aviso">Ciclo das ausentes nº {p.cicloAusentes.numero}</small><div>{p.cicloAusentes.fechouAgora ? <b>Fechou neste concurso</b> : <>Faltam <Mini nums={p.cicloAusentes.faltam} on={p.cicloAusentes.faltam} /></>}</div><small className="aviso">{p.cicloAusentes.concursos} concursos no ciclo</small></div>
        <div className="card" style={{ margin: 0 }}><small className="aviso">Repetidas do anterior</small><div className="big">{p.repetidas ?? '—'}</div></div>
      </div>
      <div className="row" style={{ marginBottom: 10 }}>
        <span className="aviso">Presença nos últimos</span>
        <div className="seg">{([5, 10, 15, 20, 30, 60, 'todos'] as const).map((j) => <button key={j} aria-pressed={janela === j} onClick={() => setJanela(j)}>{j === 'todos' ? 'Todos' : j}</button>)}</div>
      </div>
      <div className="grid">
        {p.dezenas.map((d) => (
          <div key={d.dezena} className="dz">
            <strong>{p2(d.dezena)}</strong>
            {d.faltaNoCiclo && !p.ciclo.fechouAgora && <span className="tag c">C</span>}
            {d.faltaNoCicloAusentes && !p.cicloAusentes.fechouAgora && <span className="tag a">A</span>}
            {d.saiuNoUltimo && <span className="tag r">R</span>}
            <small>saiu {d.recentes} de {p.janela} · <b className="pct">{Math.round((100 * d.recentes) / p.janela)}%</b></small>
            <small>{d.atraso ? `atraso ${d.atraso}` : `saindo há ${d.seguidas}`}</small>
          </div>
        ))}
      </div>
      <p className="aviso">C falta no ciclo · A falta no ciclo das ausentes · R saiu no último concurso.</p>
    </>
  );
}

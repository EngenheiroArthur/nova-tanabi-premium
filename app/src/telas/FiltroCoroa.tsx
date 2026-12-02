import { useEffect, useState } from 'react';
import { api, type Dezena } from '../api';
import { Mini } from '../comum';

// Filtro Coroa: filtro leve e aberto, separado das Pedras Preciosas.
// Usa só as estatísticas públicas da aba Estudos para tirar algumas variáveis antes do fechamento.
type Criterio = 'menos' | 'atrasadas' | 'mais';
const CRITERIOS: { id: Criterio; nome: string; usaJanela: boolean }[] = [
  { id: 'menos', nome: 'que menos saíram', usaJanela: true },
  { id: 'atrasadas', nome: 'mais atrasadas', usaJanela: false },
  { id: 'mais', nome: 'que mais saíram', usaJanela: true },
];
const JANELAS = [10, 15, 20, 30, 60, 'todos'] as const;
type Janela = (typeof JANELAS)[number];

/** Ordena as candidatas pelo critério; empates seguem uma regra fixa para o resultado ser sempre o mesmo. */
export function escolher(dz: Dezena[], criterio: Criterio, n: number): number[] {
  const c = dz.slice();
  if (criterio === 'menos') c.sort((a, b) => a.recentes - b.recentes || b.atraso - a.atraso || a.total - b.total || a.dezena - b.dezena);
  if (criterio === 'atrasadas') c.sort((a, b) => b.atraso - a.atraso || a.recentes - b.recentes || a.total - b.total || a.dezena - b.dezena);
  if (criterio === 'mais') c.sort((a, b) => b.recentes - a.recentes || a.atraso - b.atraso || b.total - a.total || a.dezena - b.dezena);
  return c.slice(0, n).map((d) => d.dezena).sort((a, b) => a - b);
}

export function FiltroCoroa({ variaveis, tirar }: { variaveis: number[]; tirar: (dezenas: number[]) => void }) {
  const [aberto, setAberto] = useState(false);
  const [criterio, setCriterio] = useState<Criterio>('menos');
  const [n, setN] = useState(3);
  const [janela, setJanela] = useState<Janela>(15);
  const [dz, setDz] = useState<Dezena[] | null>(null);
  const [concurso, setConcurso] = useState(0);
  const [erro, setErro] = useState('');
  const crit = CRITERIOS.find((c) => c.id === criterio)!;

  useEffect(() => {
    if (!aberto) return;
    setErro('');
    api.estudos(crit.usaJanela ? janela : 15).then((p) => { setDz(p.dezenas); setConcurso(p.concurso); }).catch((e) => setErro((e as Error).message));
  }, [aberto, janela, crit.usaJanela]);

  const candidatas = (dz ?? []).filter((d) => variaveis.includes(d.dezena));
  const max = Math.max(0, Math.min(5, variaveis.length - 1));
  const escolhidas = dz ? escolher(candidatas, criterio, Math.min(n, max)) : [];
  const detalhe = (d: number) => {
    const x = dz?.find((y) => y.dezena === d);
    if (!x) return '';
    return criterio === 'atrasadas' ? `${x.atraso} sem sair` : `saiu ${x.recentes}×`;
  };

  return (
    <details className="coroa" open={aberto} onToggle={(e) => setAberto((e.target as HTMLDetailsElement).open)}>
      <summary>Filtro Coroa: tirar dezenas pela estatística</summary>
      <p className="aviso">Filtro leve e opcional: tira algumas das suas variáveis antes de fechar a matriz. Não mexe nas fixas nem nos filtros Pedras Preciosas.</p>
      <div className="coroa-linha">
        <span>Tirar as</span>
        <select value={n} onChange={(e) => setN(+e.target.value)} aria-label="Quantas dezenas tirar">
          {[1, 2, 3, 4, 5].filter((i) => i <= Math.max(1, max)).map((i) => <option key={i} value={i}>{i}</option>)}
        </select>
        <span>dezenas</span>
        <select value={criterio} onChange={(e) => setCriterio(e.target.value as Criterio)} aria-label="Critério">
          {CRITERIOS.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
        </select>
        {crit.usaJanela && <>
          <span>nos últimos</span>
          <select value={String(janela)} onChange={(e) => setJanela(e.target.value === 'todos' ? 'todos' : (+e.target.value as Janela))} aria-label="Concursos">
            {JANELAS.map((j) => <option key={j} value={String(j)}>{j === 'todos' ? 'todos os concursos' : `${j} concursos`}</option>)}
          </select>
        </>}
      </div>
      {erro && <p className="erro">{erro}</p>}
      {aberto && dz && (max < 1 ? <p className="aviso">Marque mais variáveis para usar o Filtro Coroa.</p> : (
        <div className="coroa-res">
          <span className="aviso">Até o concurso {concurso}, entre as suas variáveis:</span>
          <Mini nums={escolhidas} on={escolhidas} />
          <span className="aviso">{escolhidas.map((d) => `${String(d).padStart(2, '0')}: ${detalhe(d)}`).join(' · ')}</span>
          <button className="btn" onClick={() => tirar(escolhidas)}>Tirar {escolhidas.length === 1 ? 'esta dezena' : `estas ${escolhidas.length} dezenas`}</button>
        </div>
      ))}
    </details>
  );
}

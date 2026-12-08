import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { api, type Consulta, type Painel } from '../api';
import { Mini, p2 } from '../comum';

const NOMES: Record<number, string> = { 1: 'Dezena', 2: 'Dupla (duque)', 3: 'Trio', 4: 'Quadra', 5: 'Quina', 6: 'Sena' };
/** Faixas do Antonio: 0–40% vermelho · 41–49% amarelo · 50–60% verde escuro · 61–100% verde destaque */
const faixa = (pct: number) => { const v = Math.round(pct); return v >= 61 ? 'alta' : v >= 50 ? 'verde' : v >= 41 ? 'media' : 'baixa'; };
const LEGENDA = '0 a 40% vermelho · 41% a 49% amarelo · 50% a 60% verde escuro · 61% a 100% verde destaque';

export function Estudos({ premium, irConta, limite, sel, setSel, irJogos }: { premium: boolean; irConta: () => void; limite: number; sel: number[]; setSel: (f: (s: number[]) => number[]) => void; irJogos: () => void }) {
  const [p, setP] = useState<Painel | null>(null);
  const [janela, setJanelaBase] = useState<number | 'todos'>(5);
  const [avisoPremium, setAvisoPremium] = useState(false);
  // presença: 5 é grátis; as outras janelas são do Premium
  const setJanela = (j: number | 'todos') => { if (!premium && j !== 5) { setAvisoPremium(true); return; } setAvisoPremium(false); setJanelaBase(j); };
  useEffect(() => { if (premium) setJanelaBase((j) => (j === 5 ? 15 : j)); }, [premium]);
  const [erro, setErro] = useState('');
  const [comp, setComp] = useState<Consulta | null>(null);
  useEffect(() => { api.estudos(janela).then(setP).catch((e) => setErro(e.message)); }, [janela]);
  useEffect(() => {
    // a comparação "saíram juntas" vai até 15 dezenas
    if (!sel.length || sel.length > 15) { setComp(null); return; }
    let vivo = true;
    const t = setTimeout(() => { api.consulta(sel).then((c) => { if (vivo) setComp(c); }).catch(() => { if (vivo) setComp(null); }); }, 250); // espera os toques rápidos e, se falhar, só esconde a comparação
    return () => { vivo = false; clearTimeout(t); };
  }, [sel]);
  const [avisoLimite, setAvisoLimite] = useState(false);
  // O quadro de comparação fica acima do volante e muda de altura a cada toque. O Safari do iPhone não
  // segura a rolagem sozinho (a tela "pulava"): guardamos onde o volante estava e compensamos a diferença.
  const volanteRef = useRef<HTMLDivElement>(null);
  const ancora = useRef<number | null>(null);
  const topoVolante = () => volanteRef.current?.getBoundingClientRect().top ?? null;
  useEffect(() => {
    const aoRolar = () => { if (ancora.current !== null) ancora.current = topoVolante(); };
    addEventListener('scroll', aoRolar, { passive: true });
    return () => removeEventListener('scroll', aoRolar);
  }, []);
  useLayoutEffect(() => {
    const antes = ancora.current, agora = topoVolante();
    if (antes !== null && agora !== null && Math.abs(agora - antes) > 1) scrollBy(0, agora - antes);
    if (ancora.current !== null) ancora.current = topoVolante();
  }, [sel, comp, avisoLimite]);
  // o limite segue o "Dezenas no jogo" do Painel numérico do Faça seu jogo (15 se não foi mexido)
  const alternar = (d: number) => {
    ancora.current = topoVolante();
    if (!sel.includes(d) && sel.length >= limite) { setAvisoLimite(true); return; }
    setAvisoLimite(false);
    setSel((s) => (s.includes(d) ? s.filter((x) => x !== d) : s.length >= limite ? s : [...s, d].sort((a, b) => a - b)));
  };
  // se o limite baixou no Painel numérico, tira as últimas tocadas que passaram dele
  useEffect(() => { if (sel.length > limite) setSel((s) => s.slice(0, limite)); }, [limite]); // eslint-disable-line react-hooks/exhaustive-deps
  if (erro) return <p className="erro">{erro}</p>;
  if (!p) return <p className="sub">Carregando…</p>;
  return (
    <>
      <h1>Estatística e dados</h1>
      <p className="sub">Até o concurso {p.concurso}.{premium ? '' : ' Os últimos 5 concursos são grátis; as outras opções são do Premium.'}</p>
      <div className="grid" style={{ marginBottom: 14 }}>
        <div className="card" style={{ margin: 0 }}><small className="aviso">Ciclo das dezenas nº {p.ciclo.numero}</small><div>{p.ciclo.fechouAgora ? <b>Fechou neste concurso</b> : <>{p.ciclo.faltam.length === 1 ? 'Falta' : 'Faltam'} <Mini nums={p.ciclo.faltam} on={p.ciclo.faltam} /></>}</div><small className="aviso">{p.ciclo.concursos} {p.ciclo.concursos === 1 ? 'concurso' : 'concursos'} no ciclo</small></div>
        <div className="card" style={{ margin: 0 }}><small className="aviso">Ciclo das ausentes nº {p.cicloAusentes.numero}</small><div>{p.cicloAusentes.fechouAgora ? <b>Fechou neste concurso</b> : <>{p.cicloAusentes.faltam.length === 1 ? 'Falta' : 'Faltam'} <Mini nums={p.cicloAusentes.faltam} on={p.cicloAusentes.faltam} /></>}</div><small className="aviso">{p.cicloAusentes.concursos} {p.cicloAusentes.concursos === 1 ? 'concurso' : 'concursos'} no ciclo</small></div>
        <div className="card" style={{ margin: 0 }}><small className="aviso">Repetidas do anterior</small><div className="big">{p.repetidas ?? '—'}</div></div>
        <div className="card inverso" style={{ margin: 0 }}>
          <small className="aviso">Ciclo inverso</small>
          <div>{p.cicloInverso.faltam.length === 1 ? 'Falta' : 'Faltam'} <Mini nums={p.cicloInverso.faltam} on={p.cicloInverso.faltam} /></div>
          <small className="aviso">Se {p.cicloInverso.faltam.length === 1 ? 'esta dezena sair' : 'estas dezenas saírem'}, fecha um ciclo iniciado no concurso {p.cicloInverso.inicio}, hoje com {p.cicloInverso.concursos} {p.cicloInverso.concursos === 1 ? 'concurso' : 'concursos'}.</small>
        </div>
      </div>
      <div className="row" style={{ marginBottom: 10 }}>
        <span className="aviso">Quantas vezes cada dezena saiu nos últimos</span>
        <div className="seg">{([5, 10, 15, 20, 30, 60, 'todos'] as const).map((j) => <button key={j} className={!premium && j !== 5 ? 'bloq' : undefined} aria-pressed={janela === j} onClick={() => setJanela(j)} title={!premium && j !== 5 ? 'Só no Premium' : undefined}>{!premium && j !== 5 ? '🔒 ' : ''}{j === 'todos' ? 'Todos' : j}</button>)}</div>
        <span className="aviso">concursos</span>
      </div>
      {avisoPremium && <p className="aviso premium-aviso">🔒 Ver os últimos 10, 15, 20, 30, 60 ou todos os concursos é do Premium. <button className="btn peq" onClick={irConta}>Ver o Premium</button></p>}
      <div className="comparar card">
        {!sel.length ? (
          <p className="aviso" style={{ margin: 0 }}><b>Saíram juntas?</b> Toque em duas ou mais dezenas do quadro (por exemplo 02 e 10) e veja quantas vezes elas saíram no mesmo sorteio nos últimos 5, 10, 15 concursos e em toda a história.
            Cores: {LEGENDA}.</p>
        ) : (
          <>
            <div className="row" style={{ justifyContent: 'space-between' }}>
              <span className="row" style={{ gap: 6 }}><b>{NOMES[sel.length] ?? `${sel.length} dezenas`}</b><Mini nums={sel} on={sel} /></span>
              <span className="row" style={{ gap: 6 }}>
                <button className="btn peq" onClick={irJogos}>Levar ao Faça seu jogo</button>
                <button className="btn alt peq" onClick={() => { setSel(() => []); setAvisoLimite(false); }}>Limpar</button>
              </span>
            </div>
            <small className="aviso">{sel.length} de {limite} dezenas escolhidas. Elas já vão marcadas no cartão do Faça seu jogo.</small>
            {avisoLimite && <p className="aviso premium-aviso" style={{ margin: '6px 0 0' }}>Você já escolheu {limite} dezenas, o número de “Dezenas no jogo” do Painel numérico. Desmarque uma para trocar, ou aumente as dezenas no Painel numérico do Faça seu jogo.</p>}
            {sel.length > 15 && <small className="aviso">A comparação “saíram juntas” mostra até 15 dezenas; com {sel.length} ela fica de lado, mas a escolha vale para o jogo.</small>}
            {comp && sel.length <= 15 && (
              <>
                <div className={`comparar-janelas${comp.dezenas.join() === sel.join() ? '' : ' atualizando'}`}>
                  {[...comp.ultimos.filter((u) => u.janela <= 60).map((u) => ({ j: u.janela as number | 'todos', n: Math.min(u.janela, comp.concursos), v: u.vezes })), { j: 'todos' as const, n: comp.concursos, v: comp.vezes }].map((u) => {
                    const pct = (100 * u.v) / u.n;
                    return (
                      <button key={u.j} className={`janela ${faixa(pct)} ${janela === u.j ? 'atual' : ''}`} onClick={() => setJanela(u.j)}>
                        <small>{u.j === 'todos' ? 'Todos' : `Últimos ${u.j}`}</small>
                        <b>{pct.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%</b>
                        <small>saiu {u.v.toLocaleString('pt-BR')} de {u.n.toLocaleString('pt-BR')}</small>
                      </button>
                    );
                  })}
                </div>
                <small className="aviso">{comp.atraso === 0 ? `Saíram juntas no último concurso (${comp.ultimoConcurso}).` : `Estão há ${comp.atraso} ${comp.atraso === 1 ? 'concurso' : 'concursos'} sem sair juntas · maior atraso da história: ${comp.maiorAtraso}.`}</small>
              </>
            )}
          </>
        )}
      </div>
      <div className="estudos-lado">
        <div ref={volanteRef}>
        <div className="volante-cab"><b>Lotofácil</b><small>presença nos últimos {p.janela === p.concurso ? 'todos os' : p.janela} jogos</small></div>
        <div className="volante-grid">
        {[...p.dezenas].sort((a, b) => a.dezena - b.dezena).map((d) => (
          <button key={d.dezena} className={`dz ${faixa((100 * d.recentes) / p.janela)} ${sel.includes(d.dezena) ? 'sel' : ''}`} aria-pressed={sel.includes(d.dezena)} onClick={() => alternar(d.dezena)}>
            <strong>{p2(d.dezena)}</strong>
            {d.faltaNoCiclo && !p.ciclo.fechouAgora && <span className="tag c">C</span>}
            {d.faltaNoCicloAusentes && !p.cicloAusentes.fechouAgora && <span className="tag a">A</span>}
            {d.saiuNoUltimo && <span className="tag r">R</span>}
            <b className="pct">{Math.round((100 * d.recentes) / p.janela)}%</b>
            <small>{d.recentes} de {p.janela}</small>
            <small>{d.atraso ? `atraso ${d.atraso}` : `saindo há ${d.seguidas}`}</small>
          </button>
        ))}
        </div>
        <div className="volante-legenda"><span className="baixa">0–40%</span><span className="media">41–49%</span><span className="verde">50–60%</span><span className="alta">61–100%</span></div>
        <ul className="marcas-legenda" aria-label="O que significam as letras nos cantos">
          <li><span className="tag c">C</span> falta sair no ciclo atual</li>
          <li><span className="tag r">R</span> repetente: saiu no último concurso</li>
          <li><span className="tag a">A</span> falta no ciclo das ausentes: ainda não ficou de fora de nenhum concurso neste ciclo</li>
          <li className="sel-contador" aria-label={`${sel.length} dezenas selecionadas`}><span className="sel-amostra" aria-hidden="true" /><b>{sel.length}</b> {sel.length === 1 ? 'selecionada' : 'selecionadas'}</li>
        </ul>
      </div>
        {p.juntas && (
          <aside className="juntas" aria-label="Dezenas amigas">
            <h2 className="passo">Dezenas amigas</h2>
            <p className="aviso" style={{ marginTop: 0 }}>Duplas, trios e quadras que mais saíram juntos.</p>
            <p className="aviso">Nos últimos {p.juntas.janela === p.concurso ? `${p.concurso} concursos (todos)` : `${p.juntas.janela} concursos`}. Empate: vence a que mais saiu no histórico todo.</p>
            {p.juntas.tamanhos.map((t) => (
              <div key={t.k} className="junta-grupo">
                <b>{t.nome}</b>
                {t.top.map((j) => (
                  <div key={j.dezenas.join('-')} className="junta">
                    <Mini nums={j.dezenas} on={j.dezenas} />
                    <small>saiu {j.vezes} de {p.juntas!.janela} · <b className="pct">{Math.round((100 * j.vezes) / p.juntas!.janela)}%</b></small>
                  </div>
                ))}
                {t.empatadas > 0 && <small className="aviso">+ {t.empatadas} {t.empatadas === 1 ? 'outra empatada' : 'outras empatadas'} com a 3ª</small>}
              </div>
            ))}
          </aside>
        )}
      </div>
      <p className="aviso">Cores pela presença nos jogos escolhidos: {LEGENDA}. Toque nas dezenas para comparar. C falta no ciclo · A falta no ciclo das ausentes · R saiu no último concurso. Ciclo inverso: contando do último concurso para trás, as dezenas que ainda faltam para completar as 25.</p>
    </>
  );
}

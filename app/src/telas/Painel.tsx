import { useEffect, useState } from 'react';
import { api, type Atrasada, type Consulta, type Geral, type Premio } from '../api';
import { Aviso, Mini, p2 } from '../comum';

// Painel estatístico: a tela que a pessoa abre todo dia para ver o ciclo, o último concurso,
// os atrasos e como estão as combinações que ela acompanha.

const CHAVE = 'ntp-acompanhar';
const lerLista = (): number[][] => { try { const s = localStorage.getItem(CHAVE); return s ? JSON.parse(s) : []; } catch { return []; } };
const salvarLista = (l: number[][]) => { try { localStorage.setItem(CHAVE, JSON.stringify(l)); } catch { /* sem armazenamento */ } };
const MAX_ACOMPANHAR = 12;
const n1 = (x: number) => x.toLocaleString('pt-BR', { maximumFractionDigits: 1 });
const nomeTam = (k: number) => ({ 1: 'Dezena', 2: 'Dupla', 3: 'Trio', 4: 'Quadra', 5: 'Quina', 6: 'Sena' } as Record<number, string>)[k] ?? `${k} dezenas`;

function Chip({ rotulo, valor, normal, ok }: { rotulo: string; valor: string | number; normal: string; ok: boolean }) {
  return (
    <div className={`chip ${ok ? '' : 'fora-normal'}`}>
      <small>{rotulo}</small><b>{valor}</b><small>{ok ? 'normal' : 'diferente'}: {normal}</small>
    </div>
  );
}

function ListaAtraso({ titulo, itens }: { titulo: string; itens: Atrasada[] }) {
  return (
    <div className="atraso-lista">
      <h3>{titulo}</h3>
      {itens.map((a) => (
        <div key={a.dezenas.join('-')} className="atraso-item">
          <Mini nums={a.dezenas} />
          <span>há <b>{a.atraso}</b> {a.atraso === 1 ? 'concurso' : 'concursos'} sem sair <small>· maior atraso da história: {a.recorde}</small>{a.atraso >= a.recorde && <span className="tag rec">RECORDE</span>}</span>
        </div>
      ))}
    </div>
  );
}

const ult = (c: Consulta, j: number) => c.ultimos.find((u) => u.janela === j)?.vezes ?? 0;

function CartaoConsulta({ c, remover, acompanhar, acompanhando }: { c: Consulta; remover?: () => void; acompanhar?: () => void; acompanhando?: boolean }) {
  const pct = c.esperado ? (c.vezes / c.esperado - 1) * 100 : 0;
  const status = c.atraso === 0 ? <span className="tag ok">SAIU NO ÚLTIMO</span>
    : c.atraso >= c.maiorAtraso ? <span className="tag rec">NO RECORDE DE ATRASO</span>
    : c.intervaloMedio && c.atraso > c.intervaloMedio * 2 ? <span className="tag at">ATRASADA</span> : null;
  return (
    <div className="consulta">
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <span className="row" style={{ gap: 6 }}><b>{nomeTam(c.dezenas.length)}</b><Mini nums={c.dezenas} on={c.dezenas} />{status}</span>
        {remover && <button className="btn alt peq" onClick={remover} aria-label="Parar de acompanhar">Remover</button>}
        {acompanhar && <button className="btn peq" disabled={acompanhando} onClick={acompanhar}>{acompanhando ? 'Acompanhando' : 'Acompanhar'}</button>}
      </div>
      <div className="consulta-nums">
        <div><b>{c.atraso === 0 ? 'Saiu' : c.atraso}</b><small>{c.atraso === 0 ? `no concurso ${c.ultimoConcurso}` : c.atraso === 1 ? 'concurso sem sair' : 'concursos sem sair'}</small></div>
        <div><b>{c.maiorAtraso}</b><small>maior atraso da história</small></div>
        <div><b>{c.intervaloMedio ? n1(c.intervaloMedio) : '–'}</b><small>costuma sair a cada (concursos)</small></div>
        <div><b>{c.vezes.toLocaleString('pt-BR')}</b><small>vezes juntas em {c.concursos.toLocaleString('pt-BR')} ({pct >= 0 ? '+' : ''}{n1(pct)}% do esperado)</small></div>
      </div>
      <small className="aviso">Nos últimos 10: {ult(c, 10)}× · 30: {ult(c, 30)}× · 100: {ult(c, 100)}×{c.ultimoConcurso && c.atraso > 0 ? ` · última vez no concurso ${c.ultimoConcurso}` : ''}</small>
    </div>
  );
}

export function Painel({ irJogos }: { irJogos: () => void }) {
  const [g, setG] = useState<Geral | null>(null);
  const [erro, setErro] = useState('');
  const [escolha, setEscolha] = useState<number[]>([]);
  const [res, setRes] = useState<Consulta | null>(null);
  const [lista, setLista] = useState<number[][]>(lerLista);
  const [acomp, setAcomp] = useState<Record<string, Consulta>>({});
  const chave = (d: number[]) => d.join('-');

  useEffect(() => { api.painel().then(setG).catch((e) => setErro((e as Error).message)); }, []);
  useEffect(() => {
    lista.filter((d) => !acomp[chave(d)]).forEach((d) => api.consulta(d).then((c) => setAcomp((o) => ({ ...o, [chave(d)]: c }))).catch(() => {}));
  }, [lista]); // eslint-disable-line react-hooks/exhaustive-deps

  const alternar = (d: number) => { setRes(null); setEscolha((e) => (e.includes(d) ? e.filter((x) => x !== d) : e.length >= 15 ? e : [...e, d].sort((a, b) => a - b))); };
  const consultar = () => api.consulta(escolha).then(setRes).catch((e) => setErro((e as Error).message));
  const mudarLista = (l: number[][]) => { setLista(l); salvarLista(l); };
  const jaAcompanha = res ? lista.some((d) => chave(d) === chave(res.dezenas)) : false;

  if (erro && !g) return <p className="erro">{erro}</p>;
  if (!g) return <p className="aviso">Carregando o painel…</p>;
  const p = g.ultimo.perfil, cm = g.comum;
  const ci = g.ciclo;
  const maxCiclo = Math.max(...ci.ultimos, ci.concursos, 1);

  return (
    <>
      <h1>Painel Lotofácil</h1>
      <p className="sub">Resultados e estatísticas atualizados automaticamente logo após cada sorteio da CAIXA. Concurso {g.concurso} · {g.data}</p>

      {g.aguardando && <p className="aviso-aguardando" role="status">⏳ Aguardando o resultado oficial da CAIXA do concurso {g.aguardando.concurso} ({g.aguardando.data}). Assim que for publicado, o app atualiza sozinho.</p>}

      {g.premio && <CartaoPremio p={g.premio} concurso={g.concurso} />}

      <div className="painel-topo">
        <div className="card">
          <h3 style={{ marginTop: 0 }}>Último concurso · {g.concurso}</h3>
          <div className="balls">{Array.from({ length: 25 }, (_, i) => i + 1).map((n) => <div key={n} className={`ball ${g.ultimo.dezenas.includes(n) ? 'sorteada' : ''}`} style={{ display: 'grid', placeItems: 'center' }}>{p2(n)}</div>)}</div>
          <div className="chips">
            <Chip rotulo="Nº de pares / ímpares" valor={`${p.pares} / ${p.impares}`} normal={`${cm.pares} / ${15 - cm.pares}`} ok={Math.abs(p.pares - cm.pares) <= 1} />
            <Chip rotulo="Soma das dezenas" valor={p.soma} normal={`${cm.soma[0]} a ${cm.soma[1]}`} ok={p.soma >= cm.soma[0] && p.soma <= cm.soma[1]} />
            <Chip rotulo="Nº de repetidas do concurso anterior" valor={g.ultimo.repetidas ?? '–'} normal={`${cm.repetidas}`} ok={g.ultimo.repetidas !== null && Math.abs(g.ultimo.repetidas - cm.repetidas) <= 1} />
            <Chip rotulo="Nº de primos" valor={p.primos} normal={`${cm.primos}`} ok={Math.abs(p.primos - cm.primos) <= 1} />
            <Chip rotulo="Nº na moldura / no centro" valor={`${p.moldura} / ${p.centro}`} normal={`${cm.moldura} / ${15 - cm.moldura}`} ok={Math.abs(p.moldura - cm.moldura) <= 1} />
          </div>
          {g.ultimo.voltaram.length > 0 && <p className="aviso">Voltaram depois de 3 ou mais concursos sem sair: <b>{g.ultimo.voltaram.map(p2).join(', ')}</b></p>}
        </div>

        <div className={`card ciclo ${ci.fechouAgora ? 'fechou' : ''}`}>
          <h3 style={{ marginTop: 0 }}>Ciclo das dezenas nº {ci.numero}</h3>
          <p className="aviso" style={{ marginTop: 0 }}>O ciclo fecha quando todas as 25 dezenas já saíram pelo menos uma vez. {ci.fechouAgora ? '' : 'Estas são as que ainda faltam.'}</p>
          {ci.fechouAgora ? (
            <p className="ciclo-grande">FECHOU no concurso {g.concurso}<small>Saíram as 25 dezenas em {ci.concursos} concursos. O ciclo {ci.numero + 1} começa no próximo sorteio.</small></p>
          ) : (
            <>
              <p className="ciclo-grande">{ci.faltam.length === 1 ? 'Falta' : 'Faltam'} {ci.faltam.length} {ci.faltam.length === 1 ? 'dezena' : 'dezenas'}<small>{ci.concursos} {ci.concursos === 1 ? 'concurso' : 'concursos'} neste ciclo · um ciclo costuma fechar em {n1(ci.media)} concursos</small></p>
              <div className="row">{ci.faltam.map((f) => <span key={f.dezena} className="falta"><b>{p2(f.dezena)}</b><small>{f.atraso} sem sair</small></span>)}</div>
            </>
          )}
          <div className="ciclo-barras" aria-label="Duração dos últimos ciclos">
            {ci.ultimos.map((d, i) => <span key={i} style={{ height: `${(d / maxCiclo) * 100}%` }} title={`${d} concursos`}><i>{d}</i></span>)}
            {!ci.fechouAgora && <span className="atual" style={{ height: `${(ci.concursos / maxCiclo) * 100}%` }}><i>{ci.concursos}</i></span>}
          </div>
          <small className="aviso">Duração dos últimos ciclos (em concursos){ci.fechouAgora ? '' : '; a barra dourada é o ciclo de agora'}.</small>
          <div className="inverso-linha">
            <b>Ciclo inverso</b>
            <span>{g.inverso.faltam.length === 1 ? 'Falta' : 'Faltam'} <Mini nums={g.inverso.faltam} on={g.inverso.faltam} /></span>
            <small className="aviso">Contando do último concurso para trás: se {g.inverso.faltam.length === 1 ? 'esta dezena sair' : 'estas dezenas saírem'}, fecha um ciclo iniciado no concurso {g.inverso.inicio} ({g.inverso.concursos} concursos).</small>
          </div>
        </div>
      </div>

      <div className="card">
        <h3 style={{ marginTop: 0 }}>Minha combinação ainda está atrasada?</h3>
        <p className="aviso" style={{ marginTop: 0 }}>Toque em 1 a 15 dezenas (uma dupla, um trio, as suas dezenas da sorte) e veja há quantos concursos elas não saem juntas.</p>
        <div className="balls">{Array.from({ length: 25 }, (_, i) => i + 1).map((n) => <button key={n} className={`ball ${escolha.includes(n) ? 'fixa' : ''}`} aria-pressed={escolha.includes(n)} onClick={() => alternar(n)}>{p2(n)}</button>)}</div>
        <div className="row" style={{ marginTop: 10 }}>
          <button className="btn" disabled={!escolha.length} onClick={consultar}>Consultar {escolha.length ? nomeTam(escolha.length).toLowerCase() : ''}</button>
          {escolha.length > 0 && <button className="btn alt" onClick={() => { setEscolha([]); setRes(null); }}>Limpar</button>}
        </div>
        {res && <CartaoConsulta c={res} acompanhando={jaAcompanha || lista.length >= MAX_ACOMPANHAR}
          acompanhar={() => { mudarLista([...lista, res.dezenas]); setAcomp((o) => ({ ...o, [chave(res.dezenas)]: res })); }} />}
      </div>

      {lista.length > 0 && (
        <div className="card">
          <h3 style={{ marginTop: 0 }}>Combinações que eu acompanho</h3>
          <p className="aviso" style={{ marginTop: 0 }}>Ficam salvas neste celular ou computador e se atualizam a cada sorteio. Se você limpar o navegador, elas serão excluídas também, e em outro aparelho elas não aparecerão.</p>
          {lista.map((d) => acomp[chave(d)]
            ? <CartaoConsulta key={chave(d)} c={acomp[chave(d)]} remover={() => mudarLista(lista.filter((x) => chave(x) !== chave(d)))} />
            : <p key={chave(d)} className="aviso">Carregando {d.map(p2).join(' ')}…</p>)}
        </div>
      )}

      <div className="card">
        <h3 style={{ marginTop: 0 }}>Mais atrasadas agora</h3>
        <div className="atrasos">
          <ListaAtraso titulo="Dezenas mais atrasadas" itens={g.dezenasAtrasadas} />
          <ListaAtraso titulo="Duplas mais atrasadas" itens={g.duplasAtrasadas} />
          <ListaAtraso titulo="Trios mais atrasados" itens={g.triosAtrasados} />
        </div>
        <p className="aviso">Atraso é há quantos concursos a dezena (ou dupla, ou trio) não sai. Quando o atraso de hoje alcança o maior da história, aparece a marca RECORDE.</p>
      </div>

      <div className="card">
        <h3 style={{ marginTop: 0 }}>Quentes, frias e em sequência</h3>
        <div className="atrasos">
          <div className="atraso-lista"><h3>Quentes (últimos 10)</h3>{g.quentes.map((q) => <div key={q.dezena} className="atraso-item"><Mini nums={[q.dezena]} on={[q.dezena]} /><span>saiu em <b>{q.vezes}</b> dos últimos 10</span></div>)}</div>
          <div className="atraso-lista"><h3>Frias (últimos 10)</h3>{g.frias.map((q) => <div key={q.dezena} className="atraso-item"><Mini nums={[q.dezena]} /><span>saiu em <b>{q.vezes}</b> dos últimos 10</span></div>)}</div>
          <div className="atraso-lista"><h3>Saindo seguidas</h3>{g.seguidas.length ? g.seguidas.map((q) => <div key={q.dezena} className="atraso-item"><Mini nums={[q.dezena]} fx={[q.dezena]} /><span><b>{q.seguidas}</b> concursos seguidos</span></div>) : <p className="aviso">Nenhuma dezena saiu em 3 ou mais concursos seguidos.</p>}</div>
        </div>
        <p className="aviso">Quentes: as que mais saíram nos últimos 10 concursos. Frias: as que menos saíram. Saindo seguidas: as que saíram em 3 ou mais concursos seguidos, até o último.</p>
        <div className="row" style={{ marginTop: 12 }}><button className="btn" onClick={irJogos}>Usar no Faça seu jogo</button></div>
      </div>
      <Aviso />
    </>
  );
}

const reais = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: v >= 100 ? 0 : 2 });
const reaisCent = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

function CartaoPremio({ p, concurso }: { p: Premio; concurso: number }) {
  const atual = p.concurso === concurso;
  const g15 = p.faixas.find((f) => f.acertos === 15);
  return (
    <div className="card premio">
      {atual && (
        <div className="premio-res">
          <small>Concurso {p.concurso} · {p.data}</small>
          <b className={p.acumulou ? 'acumulou' : ''}>{p.acumulou ? 'ACUMULOU!' : `${g15?.ganhadores ?? 0} ${g15?.ganhadores === 1 ? 'ganhador' : 'ganhadores'} de 15 pontos`}</b>
          {!p.acumulou && p.locais.length > 0 && <small>{p.locais.join(' · ')}</small>}
          {p.faixas.length > 0 && <table className="premio-faixas"><thead><tr><th>Acertos</th><th>Ganhadores</th><th>Prêmio</th></tr></thead><tbody>{p.faixas.map((f) => (
            <tr key={f.acertos}><td>{f.acertos} pontos</td><td>{f.ganhadores.toLocaleString('pt-BR')}</td><td>{f.ganhadores ? reaisCent(f.premio) : '–'}</td></tr>
          ))}</tbody></table>}
        </div>
      )}
      <div className="premio-prox">
        <small>Estimativa para {p.proximo.data} · Concurso {p.proximo.concurso}</small>
        <b>{reais(p.proximo.estimativa)}</b>
      </div>
      <p className="aviso" style={{ margin: '8px 0 0' }}>Valores divulgados pela CAIXA. Confira sempre no site oficial.</p>
    </div>
  );
}

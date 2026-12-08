import { useEffect, useState, type ReactNode } from 'react';
import { api, temLogin, type RespostaJogos } from '../api';
import { Aviso, Mini, p2 } from '../comum';
import { sortear } from '../volante';
import { Impressao } from './Impressao';
import { EnviarCaixa } from './EnviarCaixa';
import { FiltroCoroa } from './FiltroCoroa';
import { AnaliseEscolha } from './AnaliseEscolha';
import { QuadroResumo } from './QuadroResumo';

type Estado = 0 | 1 | 2; // não usada, fixa, variável
const MATRIZES = [
  { id: '15', nome: 'Fechamento completo', desc: 'Garantia de 15 pontos (prêmio principal): todas as combinações. Sem corte, se as 15 sorteadas estiverem nas suas dezenas, um jogo faz os 15 pontos.', premium: false },
  { id: 'colo', nome: 'Fechamento reduzido', desc: 'Garantia de 14 pontos: bem menos jogos. Sem corte, se as 15 sorteadas estiverem nas suas dezenas, um jogo faz pelo menos 14 pontos (os 15 não ficam garantidos).', premium: true },
] as const;
import { comb, custo, reais, sugestoesOrcamento, PRECO_APOSTA, escolherInteligente, frequencia, gerarSobMedida } from '../aposta';
import { MinhasApostas } from './MinhasApostas';
import { MeusFiltros } from './MeusFiltros';
import { VerificarGarantia } from './VerificarGarantia';
import { Simular } from './Simular';
const fmt = (n: number) => n.toLocaleString('pt-BR');
// tolerância = quantos filtros Pedras Preciosas um jogo pode reprovar e continuar
const NIVEIS = [
  { tol: 0, rei: 'Rei Arthur', nome: 'Nervoso', texto: 'Corte máximo: o jogo só fica se passar em todas as pedras. Sobram poucos jogos, às vezes nenhum.' },
  { tol: 1, rei: 'Rei Antônio', nome: 'Forte', texto: 'O jogo pode reprovar em 1 pedra e continuar. Corta bastante.' },
  { tol: 2, rei: 'Rainha Laura', nome: 'Moderado', texto: 'O jogo pode reprovar em até 2 pedras. Equilíbrio entre cortar e manter jogos.' },
  { tol: 3, rei: 'Rainha Luana', nome: 'Suave', texto: 'O jogo pode reprovar em até 3 pedras. Corte mais leve, sobram mais jogos.' },
];

type Meta = { total: number; fixas: number } | null;
export function Jogos({ premium, irConta, metaInicial = null, aoMudarMeta, doQuadro = [], limparQuadro }: { premium: boolean; irConta: () => void; metaInicial?: Meta; aoMudarMeta?: (m: Meta) => void; doQuadro?: number[]; limparQuadro?: () => void }) {
  // começa vazio: o usuário escolhe fixas, variáveis e excluídas. Se ele tocou dezenas na Estatística e dados, elas já vêm marcadas como variáveis
  const [cartao, setCartao] = useState<Estado[]>(() => Array.from({ length: 25 }, (_, i) => (doQuadro.includes(i + 1) ? 2 : 0)));
  const [vieram] = useState(doQuadro.length);
  const [modo, setModo] = useState<Estado>(1);
  const [tol, setTol] = useState(1);
  const [matriz, setMatriz] = useState<'15' | 'colo'>('15');
  const [usarFiltros, setUsarFiltros] = useState(true);
  const [coroa, setCoroa] = useState<number[]>([]);
  const [vista, setVista] = useState<'montar' | 'analise'>('montar');
  const [res, setRes] = useState<RespostaJogos | null>(null);
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState('');
  // jogos escolhidos para copiar/imprimir: todos (fechamento completo) ou só uma parte sorteada
  const [sel, setSel] = useState<number[][] | null>(null);
  const [qtd, setQtd] = useState('');
  const [sorteando, setSorteando] = useState(false);
  // retrato das escolhas no momento em que o fechamento foi gerado (vai no cabeçalho do .txt)
  const [escolha, setEscolha] = useState<{ fixas: number[]; variaveis: number[]; fora: number[]; coroa: number[]; tol: number; matriz: '15' | 'colo'; filtros: boolean } | null>(null);
  const fixas = cartao.flatMap((e, i) => (e === 1 ? [i + 1] : []));
  const variaveis = cartao.flatMap((e, i) => (e === 2 ? [i + 1] : []));
  const fora = cartao.flatMap((e, i) => (e === 0 ? [i + 1] : []));
  const k = 15 - fixas.length;
  const completo = fixas.length <= 15 ? comb(variaveis.length, k) : 0;
  const problema = fixas.length > 15 ? 'No máximo 15 fixas.'
    : fixas.length + variaveis.length < 15 ? `${15 - fixas.length - variaveis.length === 1 ? 'Falta 1 dezena' : `Faltam ${15 - fixas.length - variaveis.length} dezenas`}: escolha pelo menos 15 no total.` : '';
  // painel numérico: quantas dezenas jogar e quantas fixas; com ele ligado, as bolinhas travam no limite
  const [meta, setMeta] = useState<Meta>(metaInicial);
  useEffect(() => { aoMudarMeta?.(meta); }, [meta]); // eslint-disable-line react-hooks/exhaustive-deps
  const [manter, setManter] = useState(true);
  const [avisoPainel, setAvisoPainel] = useState('');
  const [infoPainel, setInfoPainel] = useState('');
  const [bolso, setBolso] = useState('');
  const [qtdAtalho, setQtdAtalho] = useState(5);
  const [sobGar, setSobGar] = useState(14);
  const [sobCond, setSobCond] = useState(15);
  const [sobProg, setSobProg] = useState<number | null>(null);
  const gerarSob = async () => {
    setErro(''); setRes(null); setSel(null); setQtd(''); setSobProg(0);
    try {
      const esc = [...fixas, ...variaveis].sort((a, b) => a - b);
      const js = await gerarSobMedida(esc, fixas, sobGar, sobCond, (p) => setSobProg(p));
      setEscolha({ fixas, variaveis, fora, coroa, tol, matriz, filtros: false });
      setRes({ matrizPura: js.length, filtrado: false, total: js.length, jogos: js, truncado: false, matriz: `sob ${sobGar}/${sobCond}`, premium: true });
      setSel(js);
    } catch (e) { setErro((e as Error).message); }
    setSobProg(null);
  };
  const [jogosSalvos, setJogosSalvos] = useState<number[][] | null>(null);
  const [comoEscolher, setComoEscolher] = useState<'acaso' | 'inteligente'>('inteligente');
  const [carregandoAtalho, setCarregandoAtalho] = useState('');
  /** marca uma lista de dezenas no modo atual, respeitando a trava do painel numérico */
  const marcarLista = (ds: number[], nome: string) => {
    setCartao((c) => {
      const n = c.slice();
      let tot = n.filter((e) => e !== 0).length, fx = n.filter((e) => e === 1).length, pulou = 0;
      for (const d of ds) {
        const e = n[d - 1];
        if (e === modo) continue;
        if (modo !== 0 && meta) {
          if (e === 0 && tot >= meta.total) { pulou++; continue; }
          if (modo === 1 && fx >= meta.fixas) { pulou++; continue; }
        }
        if (e === 0 && modo !== 0) tot++;
        if (e !== 0 && modo === 0) tot--;
        if (modo === 1) fx++; else if (e === 1) fx--;
        n[d - 1] = modo;
      }
      setAvisoPainel(pulou ? `${pulou} ${pulou === 1 ? 'dezena' : 'dezenas'} (${nome}) ${pulou === 1 ? 'ficou' : 'ficaram'} de fora por causa do limite do painel.` : '');
      return n;
    });
  };
  const atalhoEstatistica = async (tipo: 'atrasadas' | 'fortes' | 'fracas') => {
    setCarregandoAtalho(tipo);
    try {
      const frase = tipo === 'atrasadas' ? `${qtdAtalho} dezenas mais atrasadas` : `${qtdAtalho} dezenas ${tipo} dos últimos 25 concursos`;
      const r = await api.pergunta(frase);
      marcarLista(r.itens.map((it) => it.dezenas[0]), tipo === 'atrasadas' ? 'atrasadas' : tipo === 'fortes' ? 'quentes' : 'frias');
    } catch (e) { setAvisoPainel((e as Error).message); }
    setCarregandoAtalho('');
  };
  /** espelho: o que estava marcado sai, o que estava fora entra como variável */
  const espelho = () => { setMeta(null); setCoroa([]); setAvisoPainel(''); setCartao((c) => c.map((e) => (e === 0 ? 2 : 0))); };
  const valorBolso = Number(bolso.replace(',', '.')) || 0;
  const sugestoes = valorBolso > 0 ? sugestoesOrcamento(valorBolso) : [];
  const marcadas = fixas.length + variaveis.length;
  const lotado = !!meta && marcadas >= meta.total;
  const toque = (i: number) => {
    const e = cartao[i], novo = e === modo ? 0 : modo;
    if (meta && e === 0 && novo !== 0 && marcadas >= meta.total) { setAvisoPainel(`Você escolheu jogar com ${meta.total} dezenas. Desmarque uma para marcar outra.`); return; }
    // fixa a mais não aumenta o custo (o jogo fica mais barato ou igual): o painel acompanha em vez de travar
    if (meta && novo === 1 && e !== 1 && fixas.length >= meta.fixas) {
      if (meta.fixas >= 14) { setAvisoPainel(`No máximo 14 fixas. Desmarque uma fixa para marcar outra.`); return; }
      setMeta({ ...meta, fixas: fixas.length + 1 }); setAvisoPainel(''); setInfoPainel(`O painel foi ajustado para ${fixas.length + 1} ${fixas.length + 1 === 1 ? 'fixa' : 'fixas'}.`);
      setCartao((c) => c.map((x, j) => (j === i ? novo : x)));
      return;
    }
    setAvisoPainel(''); setInfoPainel('');
    setCartao((c) => c.map((x, j) => (j === i ? novo : x)));
  };
  const ajustar = (campo: 'total' | 'fixas' | 'fora', delta: number) => {
    setAvisoPainel(''); setInfoPainel('');
    setMeta((m) => {
      const atual = m ?? { total: Math.max(15, marcadas), fixas: Math.min(14, fixas.length) };
      let total = atual.total, fx = atual.fixas;
      if (campo === 'total') total += delta; else if (campo === 'fora') total -= delta; else fx += delta;
      total = Math.min(25, Math.max(15, total));
      fx = Math.min(14, Math.max(0, fx));
      return { total, fixas: fx };
    });
  };
  const sortearDezenas = () => {
    const base = meta ?? { total: Math.max(15, marcadas), fixas: Math.min(14, fixas.length) };
    let fx = manter ? fixas.slice() : [], vr = manter ? variaveis.slice() : [];
    if (fx.length > 14) { setInfoPainel(''); setAvisoPainel(`No máximo 14 fixas. Desmarque alguma fixa.`); return; }
    // pensado para quem não conhece o painel: se já marcou mais do que o limite, o painel se ajusta em vez de travar
    const m = { total: Math.max(base.total, fx.length + vr.length), fixas: Math.max(base.fixas, fx.length) };
    const ajustes = [m.fixas > base.fixas ? `${m.fixas} ${m.fixas === 1 ? 'fixa' : 'fixas'}` : '', m.total > base.total ? `${m.total} dezenas` : ''].filter(Boolean);
    setMeta(m);
    const embaralhar = <T,>(a: T[]) => { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
    const livres = embaralhar(Array.from({ length: 25 }, (_, i) => i + 1).filter((d) => !fx.includes(d) && !vr.includes(d)));
    vr = [...vr, ...livres.slice(0, m.total - fx.length - vr.length)];
    // completa as fixas promovendo variáveis sorteadas (as que você marcou como variáveis só viram fixas se faltar)
    const novas = embaralhar(vr.filter((d) => !variaveis.includes(d) || !manter));
    const antigas = embaralhar(vr.filter((d) => manter && variaveis.includes(d)));
    for (const d of [...novas, ...antigas]) { if (fx.length >= m.fixas) break; fx.push(d); vr = vr.filter((x) => x !== d); }
    setCoroa([]); setAvisoPainel('');
    setInfoPainel(ajustes.length ? `O painel foi ajustado para ${ajustes.join(' e ')}, para manter as que você já marcou.` : '');
    setCartao(Array.from({ length: 25 }, (_, i) => (fx.includes(i + 1) ? 1 : vr.includes(i + 1) ? 2 : 0)));

    // no celular o volante fica acima do painel: rola até ele para a pessoa ver as 15 dezenas completas
    setTimeout(() => document.querySelector('.balls')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 50);
  };
  const pedido = (extra: { quantidade?: number } = {}) => ({ fixas, fora, tolerancia: tol, matriz, desligados: [], usarFiltros, ...extra });
  const gerarCom = async (filtros: boolean) => {
    setCarregando(true); setErro(''); setRes(null); setSel(null); setQtd('');
    setEscolha({ fixas, variaveis, fora, coroa, tol, matriz, filtros });
    try { const r = await api.jogos({ ...pedido(), usarFiltros: filtros }); setRes(r); setSel(r.jogos); } catch (e) { setErro((e as Error).message); }
    setCarregando(false);
  };
  const gerar = () => gerarCom(usarFiltros);
  const n = parseInt(qtd, 10);
  const maxQ = res ? Math.min(res.total - 1, 20000) : 0;
  const qtdOk = !!res && Number.isInteger(n) && n >= 1 && n <= maxQ;
  const cortar = async () => {
    if (!res || !qtdOk) return;
    setErro('');
    // lista completa no aparelho: sorteia aqui mesmo; lista grande demais: o servidor sorteia entre todos os aprovados
    if (!res.truncado) { setSel(comoEscolher === 'inteligente' ? escolherInteligente(res.jogos, n) : sortear(res.jogos, n)); return; }
    setSorteando(true);
    try { setSel((await api.jogos(pedido({ quantidade: n }))).jogos); } catch (e) { setErro((e as Error).message); }
    setSorteando(false);
  };
  const lista = sel ?? res?.jogos ?? [];
  const parcial = !!res && lista.length < res.total;
  const info = (() => {
    if (!res || !escolha) return [];
    const L = (r: string, v: string | number) => `// ${(r + ' ').padEnd(22, '.')}: ${v}`;
    const lst = (ds: number[]) => (ds.length ? ds.map(p2).join(' ') : '-');
    const e = escolha, reduzido = e.matriz === 'colo', cortou = res.filtrado, sob = /^sob (\d+)\/(\d+)$/.exec(res.matriz);
    const nv = NIVEIS[e.tol];
    return [
      L('Modalidade', 'Lotofacil'),
      L('Numeros', e.fixas.length + e.variaveis.length),
      L('Marcados', 15),
      L('Fixos', e.fixas.length),
      L('Variaveis', e.variaveis.length),
      L('Fechamento', sob ? `Sob medida (${sob[1]} pontos se acertar ${sob[2]})` : reduzido ? 'Reduzido' : 'Completo'),
      L('Garantia', cortou ? 'sem garantia (fechamento cortado pelos filtros)' : sob ? `${sob[1]} pontos se acertar ${sob[2]}` : reduzido ? '14 pontos' : '15 pontos'),
      L('Condicao', `${sob ? sob[2] : 15} sorteadas entre os numeros escolhidos`),
      L('Numeros Variaveis', lst(e.variaveis)),
      L('Numeros Fixos', lst(e.fixas)),
      L('Numeros Retirados', lst(e.fora)),
      ...(e.coroa.length ? [L('Tirados pela Coroa', lst(e.coroa))] : []),
      L('Filtro Pedras Preciosas', cortou ? `Sim - ${nv.rei} (${nv.nome})` : 'Nao'),
      L('Jogos do fechamento', res.matrizPura.toLocaleString('pt-BR')),
      ...(cortou ? [L('Depois do corte', res.total.toLocaleString('pt-BR'))] : []),
      ...(lista.length < res.total ? [L('Sorteados para jogar', lista.length.toLocaleString('pt-BR'))] : []),
    ];
  })();
  /** mostrador inteligente: compara o cartão com o Painel numérico e diz o próximo passo */
  const mostrador = () => {
    const alvoT = meta?.total ?? null, alvoF = meta?.fixas ?? null;
    const faltaT = alvoT !== null ? alvoT - marcadas : Math.max(0, 15 - marcadas);
    const faltaF = alvoF !== null ? alvoF - fixas.length : 0;
    const dz = (n: number) => `${n} ${n === 1 ? 'dezena' : 'dezenas'}`;
    const fx = (n: number) => `${n} ${n === 1 ? 'fixa' : 'fixas'}`;
    const passos: { txt: ReactNode; acao?: ReactNode }[] = [];
    if (fixas.length > 15) passos.push({ txt: <>Desmarque <b>{fx(fixas.length - 15)}</b>: o máximo é 15 fixas.</> });
    if (faltaF > 0) passos.push({ txt: <>Marque mais <b>{fx(faltaF)}</b> (o painel pede {fx(alvoF!)}){faltaT <= 0 ? ': com Fixa, toque numa variável para transformá-la' : ''}.</>, acao: modo !== 1 ? <button className="btn alt mini-btn" onClick={() => setModo(1)}>Marcar como Fixa</button> : <small>O toque já está em <b>Fixa</b>: toque nas dezenas.</small> });
    if (faltaF < 0) passos.push({ txt: <>Você tem <b>{fx(-faltaF)} a mais</b> que o painel ({fx(alvoF!)}). Toque numa fixa para tirar, ou aumente as fixas no painel.</> });
    const faltaVar = faltaT - Math.max(0, faltaF);
    if (faltaT > 0 && faltaVar > 0) passos.push({ txt: <>{alvoT !== null ? 'Marque' : 'Marque pelo menos'} mais <b>{dz(faltaVar)}</b>{faltaF > 0 ? ' como variáveis' : ''}{alvoT !== null ? ` para chegar às ${alvoT} do painel` : ' para chegar ao mínimo de 15'}.</>, acao: faltaF <= 0 && modo === 0 ? <button className="btn alt mini-btn" onClick={() => setModo(2)}>Marcar como Variável</button> : undefined });
    if (faltaT < 0) passos.push({ txt: <>Sobram <b>{dz(-faltaT)}</b>: o painel está em {alvoT}. Desmarque {-faltaT === 1 ? 'uma' : -faltaT} ou aumente as dezenas no painel.</> });
    const pronto = !passos.length && !problema;
    const estado = pronto ? 'ok' : faltaT < 0 || faltaF < 0 || fixas.length > 15 ? 'sobra' : 'falta';
    const total = alvoT ?? Math.max(15, marcadas);
    const pctT = Math.min(100, Math.round((100 * marcadas) / total));
    return (
      <div className={`mostrador m-${estado}`} role="status" aria-live="polite">
        <div className="most-titulo">{pronto ? '✅ Cartão pronto' : estado === 'sobra' ? '⚠️ Passou do combinado' : '👉 O que falta no cartão'}</div>
        <div className="most-contas">
          <div><span>Dezenas</span><b>{marcadas}<small> / {alvoT ?? (marcadas < 15 ? '15 (mínimo)' : marcadas)}</small></b></div>
          <div><span>Fixas</span><b>{fixas.length}{alvoF !== null && <small> / {alvoF}</small>}</b></div>
          <div><span>Variáveis</span><b>{variaveis.length}{alvoT !== null && alvoF !== null && <small> / {alvoT - alvoF}</small>}</b></div>
        </div>
        <div className="most-barra" aria-hidden="true"><i style={{ width: `${pctT}%` }} /></div>
        {pronto ? <>
          <p>Jogo de <b>{marcadas} dezenas</b> com <b>{fx(fixas.length)}</b>: {fmt(completo)} {completo === 1 ? 'jogo' : 'jogos'} no fechamento completo ({reais(custo(completo))}).</p>
          <button className="btn mini-btn" onClick={() => document.getElementById('passo-fechamento')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}>Próximo passo: escolher o fechamento ↓</button>
        </> : <>
          <ol>{passos.map((p, i) => <li key={i}>{p.txt}{p.acao && <div>{p.acao}</div>}</li>)}</ol>
          {estado === 'falta' && faltaT > 0 && <button className="btn alt mini-btn" onClick={sortearDezenas}>🎲 Completar sorteando as que faltam</button>}
        </>}
        {!meta && <small className="painel-num-info">Dica: no Painel numérico você escolhe quantas dezenas e fixas quer; aqui mostra o que falta.</small>}
      </div>
    );
  };
  const copiar = () => navigator.clipboard.writeText(lista.map((j) => j.map(p2).join(' ')).join('\n'));
  return (
    <>
      <h1>Faça seu jogo</h1>
      <div className="seg abas" role="tablist" aria-label="Gerar jogos">
        <button role="tab" aria-selected={vista === 'montar'} aria-pressed={vista === 'montar'} onClick={() => setVista('montar')}>Montar</button>
        <button role="tab" aria-selected={vista === 'analise'} aria-pressed={vista === 'analise'} onClick={() => { setVista('analise'); scrollTo(0, 0); }}>Análise da escolha</button>
      </div>
      {vista === 'analise' ? <AnaliseEscolha fixas={fixas} variaveis={variaveis} voltar={() => setVista('montar')} /> : <>
      <p className="sub">Escolha as dezenas e o fechamento. O app fecha a matriz 100% e só depois, se você quiser, corta com os filtros exclusivos.</p>
      <div className="card">
        <h2 className="passo">1. Dezenas</h2>
        {vieram > 0 && <p className="aviso premium-aviso" style={{ marginTop: 0 }}>{vieram === 1 ? 'A dezena que você escolheu' : `As ${vieram} dezenas que você escolheu`} na <b>Estatística e dados</b> {vieram === 1 ? 'já está marcada' : 'já estão marcadas'} como variável. Para deixar alguma fixa, toque em <b>Fixa</b> e depois nela.</p>}
        {fixas.length + variaveis.length < 15 && (
          <ol className="como-marcar" aria-label="Como marcar">
            <li>Toque em <b>Fixa</b> e marque as dezenas que vão em <b>todos</b> os jogos.</li>
            <li>Toque em <b>Variável</b> e marque as outras dezenas que quer jogar.</li>
            <li>As que ficarem sem marcar estão <b>excluídas</b>. Escolha pelo menos 15 no total.</li>
            <li className="dica">Prefere ajuda? Use o <b>Painel numérico</b> e toque em <b>Sortear as dezenas</b>, ou os <b>Atalhos</b>.</li>
          </ol>
        )}
        <div className="row" style={{ marginBottom: 12 }}>
          <div className="seg" role="group" aria-label="O toque marca">
            <button aria-pressed={modo === 1} onClick={() => setModo(1)}>Fixa</button>
            <button aria-pressed={modo === 2} onClick={() => setModo(2)}>Variável</button>
            <button aria-pressed={modo === 0} onClick={() => setModo(0)}>Tirar</button>
          </div>
          <button className="btn alt" onClick={() => setCartao(Array(25).fill(2))}>Todas como variáveis</button>
          <button className="btn alt" onClick={() => { setCartao(Array(25).fill(0)); limparQuadro?.(); }}>Limpar</button>
        </div>
        <div className="dezenas-area">
        <div className="cartao-col">
        <div className="balls">{cartao.map((e, i) => <button key={i} className={`ball ${e === 1 ? 'fixa' : e === 2 ? 'var' : 'fora'}${e === 0 && lotado ? ' travada' : ''}`} aria-pressed={e !== 0} aria-disabled={e === 0 && lotado} aria-label={`${p2(i + 1)}: ${e === 1 ? 'fixa' : e === 2 ? 'variável' : 'fora'}`} onClick={() => toque(i)}>{p2(i + 1)}</button>)}</div>
        {mostrador()}
        </div>
        <div className="painel-num" aria-label="Painel numérico">
          <b className="painel-num-tit">Painel numérico</b>
          {([['total', 'Dezenas no jogo', meta?.total ?? Math.max(15, marcadas), 15, 25], ['fixas', 'Fixas', meta?.fixas ?? Math.min(14, fixas.length), 0, 14], ['fora', 'Excluídas', 25 - (meta?.total ?? Math.max(15, marcadas)), 0, 10]] as const).map(([campo, rotulo, v, min, max]) => (
            <div className="passo-num" key={campo}>
              <span>{rotulo}</span>
              <button aria-label={`menos ${rotulo}`} disabled={v <= min} onClick={() => ajustar(campo, -1)}>−</button>
              <output>{v}</output>
              <button aria-label={`mais ${rotulo}`} disabled={v >= max} onClick={() => ajustar(campo, 1)}>+</button>
            </div>
          ))}
          <small className="painel-num-info">{meta ? `Marcadas: ${marcadas} de ${meta.total} · fixas ${fixas.length} de ${meta.fixas}` : 'Use os botões para travar quantas dezenas e fixas você quer.'}</small>
          <div className="bolso">
            <label htmlFor="bolso">💰 Quanto quer gastar? (R$)</label>
            <input id="bolso" type="number" inputMode="decimal" min={PRECO_APOSTA} step="any" placeholder="ex.: 50" value={bolso} onChange={(e) => setBolso(e.target.value)} />
            {valorBolso > 0 && (sugestoes.length ? <div className="sugestoes">{sugestoes.map((g) => (
              <button key={g.total} className="sugestao" onClick={() => { setMeta({ total: g.total, fixas: g.fixas }); setMatriz('15'); setUsarFiltros(false); setAvisoPainel(''); }}>
                <b>{g.total} dezenas{g.fixas ? `, ${g.fixas} fixas` : ''}</b><small>{fmt(g.jogos)} {g.jogos === 1 ? 'jogo' : 'jogos'} · {reais(g.custo)}</small>
              </button>))}<small className="painel-num-info">Toque numa opção: o painel trava nela. Depois marque as dezenas ou toque em Sortear.</small></div>
              : <small className="erro">Com {reais(valorBolso)} não dá uma aposta ({reais(PRECO_APOSTA)} cada).</small>)}
          </div>
          <label className="check"><input type="checkbox" checked={manter} onChange={(e) => setManter(e.target.checked)} /> Manter as que já marquei</label>
          <button className="btn" onClick={sortearDezenas}>🎲 Sortear as dezenas</button>
          {meta && <button className="link" onClick={() => { setMeta(null); setAvisoPainel(''); setInfoPainel(''); }}>Tirar o limite</button>}
          {avisoPainel && <p className="erro" style={{ margin: 0 }}>{avisoPainel}</p>}
          {infoPainel && <p className="aviso" style={{ margin: 0 }}>{infoPainel}</p>}
        </div>
        <QuadroResumo fixas={fixas} variaveis={variaveis} />
        </div>
        <div className="atalhos">
          <b className="painel-num-tit">Atalhos de marcação</b>
          <small className="painel-num-info">Os atalhos marcam como <b>{modo === 1 ? 'fixa' : modo === 2 ? 'variável' : 'tirada'}</b> (o modo escolhido acima).</small>
          <div className="row">
            <div className="passo-num mini-passo"><button aria-label="menos" disabled={qtdAtalho <= 1} onClick={() => setQtdAtalho((q) => q - 1)}>−</button><output>{qtdAtalho}</output><button aria-label="mais" disabled={qtdAtalho >= 15} onClick={() => setQtdAtalho((q) => q + 1)}>+</button></div>
            {([['atrasadas', '⏳ Mais atrasadas'], ['fortes', '🔥 Mais quentes (25)'], ['fracas', '❄️ Mais frias (25)']] as const).map(([tipo, rotulo]) => (
              <button key={tipo} className="btn alt" disabled={!!carregandoAtalho} onClick={() => atalhoEstatistica(tipo)}>{carregandoAtalho === tipo ? '…' : rotulo}</button>
            ))}
            <button className="btn alt" onClick={espelho}>🪞 Espelho</button>
          </div>
          <div className="finais" role="group" aria-label="Marcar pelo final"><span>Pelo final:</span>{Array.from({ length: 10 }, (_, f) => <button key={f} className="chip-final" onClick={() => marcarLista(Array.from({ length: 25 }, (_, i) => i + 1).filter((d) => d % 10 === f), `final ${f}`)}>{f}</button>)}</div>
        </div>
        <p className="resumo"><b>{fixas.length}</b> fixas + <b>{variaveis.length}</b> variáveis = <b>{fixas.length + variaveis.length}</b> dezenas</p>
        {!problema && completo > 0 && <p className="custo-vivo">Fechamento completo: <b>{fmt(completo)} {completo === 1 ? 'jogo' : 'jogos'}</b> = <b>{reais(custo(completo))}</b>{completo > 1 && <small> (o fechamento reduzido e o corte com as Pedras deixam bem mais barato)</small>}</p>}
        {problema ? <p className="erro">{problema}</p> : <p className="aviso">{fixas.length + variaveis.length === 15 ? 'Uma aposta simples com estas 15 dezenas.' : `Cada jogo leva as ${fixas.length} fixas e mais ${k} das ${variaveis.length} variáveis.`}</p>}
        {coroa.length > 0 && <p className="aviso">Filtro Coroa tirou {coroa.map(p2).join(' ')}. <button className="link" onClick={() => { setCartao((c) => c.map((e, i) => (coroa.includes(i + 1) && e === 0 ? 2 : e))); setCoroa([]); }}>Desfazer</button></p>}
        <FiltroCoroa variaveis={variaveis} tirar={(ds) => { setCartao((c) => c.map((e, i) => (ds.includes(i + 1) && e === 2 ? 0 : e))); setCoroa((o) => [...new Set([...o, ...ds])].sort((a, b) => a - b)); }} />
      </div>
      <div className="card" id="passo-fechamento">
        <h2 className="passo">2. Fechamento: qual garantia você quer?</h2>
        <div className="opcoes">
          {MATRIZES.map((m) => (
            <button key={m.id} className={`opcao ${matriz === m.id ? 'on' : ''}`} aria-pressed={matriz === m.id} disabled={m.premium && !premium} onClick={() => setMatriz(m.id)}>
              <b>{m.nome}{m.premium && !premium ? ' · Premium' : ''}</b>
              <span>{m.desc}</span>
              {matriz === m.id && !problema && <span className="qtd">{m.id === '15' ? `${fmt(completo)} jogos` : 'quantidade calculada ao gerar'}</span>}
            </button>
          ))}
        </div>
        <details className="sob-medida">
          <summary>🎯 Garantia sob medida <small>(avançado{!premium ? ' · Premium' : ''})</small></summary>
          <p className="aviso">Você escolhe a garantia e o app monta poucos jogos que a asseguram. Funciona com 15 a 20 dezenas e não usa o corte das Pedras.</p>
          <div className="row">
            <label>Garantir <select value={sobGar} onChange={(e) => { const v = Number(e.target.value); setSobGar(v); if (sobCond < v) setSobCond(v); }}>{[11, 12, 13, 14, 15].map((v) => <option key={v} value={v}>{v} pontos</option>)}</select></label>
            <label>se acertar <select value={sobCond} onChange={(e) => setSobCond(Number(e.target.value))}>{[11, 12, 13, 14, 15].filter((v) => v >= sobGar).map((v) => <option key={v} value={v}>{v}</option>)}</select> entre as minhas {marcadas}</label>
          </div>
          <button className="btn" disabled={!premium || !!problema || marcadas > 20 || sobProg !== null} onClick={gerarSob}>{sobProg !== null ? `Montando… ${Math.round(sobProg * 100)}%` : 'Gerar sob medida'}</button>
          {marcadas > 20 && <small className="erro">Para a garantia sob medida, use no máximo 20 dezenas.</small>}
        </details>
      </div>
      <div className="card">
        <h2 className="passo">3. Filtros Pedras Preciosas</h2>
        <label className="check"><input type="checkbox" checked={usarFiltros} onChange={(e) => setUsarFiltros(e.target.checked)} /> Cortar o fechamento com os filtros</label>
        {usarFiltros && (<>
          <p className="aviso">Com o corte você joga menos, mas o fechamento deixa de ser matematicamente completo: os 15 ou 14 pontos do passo 2 não ficam mais assegurados.</p>
          <div style={{ marginTop: 10 }}>
            <span>Força do corte: escolha quem comanda as pedras</span>
            <div className="seg niveis" role="group" aria-label="Força do corte">{[...NIVEIS].reverse().map((n) => <button key={n.tol} aria-pressed={tol === n.tol} onClick={() => setTol(n.tol)}><b>{n.rei}</b><small>{n.nome}</small></button>)}</div>
          </div>
          <p className="nivel-texto" aria-live="polite"><b>{NIVEIS[tol].rei} ({NIVEIS[tol].nome.toLowerCase()}):</b> {NIVEIS[tol].texto}</p>
        </>)}
        <div className="row" style={{ marginTop: 14 }}>
          {temLogin() ? <button className="btn" onClick={gerar} disabled={carregando || !!problema}>{carregando ? 'Calculando…' : 'Gerar jogos'}</button>
            : <button className="btn" onClick={irConta}>Entre para gerar jogos</button>}
        </div>
        {carregando && matriz === 'colo' && <p className="aviso">Matrizes reduzidas grandes podem levar alguns minutos na primeira vez; depois ficam guardadas.</p>}
        {erro && <p className="erro">{erro}</p>}
      </div>
      {res && (
        <div className="card">
          <div className="funil">
            <div><small>Fechamento</small><b>{fmt(res.matrizPura)}</b></div>
            {res.filtrado && <><span aria-hidden="true">→</span><div><small>Depois do corte</small><b className="big">{fmt(res.total)}</b></div></>}
          </div>
          {res.truncado && !parcial && <p className="aviso">Mostrando {fmt(res.jogos.length)} jogos.</p>}
          {res.cortes && res.cortes.length > 0 && (
            <details className="cortes">
              <summary>O que cada filtro cortou</summary>
              <p className="aviso">{res.cortesAmostra ? `Estimativa sobre ${fmt(res.cortes[0].base)} jogos sorteados do fechamento.` : `Sobre os ${fmt(res.cortes[0].base)} jogos do fechamento.`} Cada filtro conta sozinho; com {NIVEIS[tol].rei.startsWith('Rainha') ? 'a' : 'o'} {NIVEIS[tol].rei}, {tol === 0 ? 'sai o jogo que reprovar em qualquer pedra' : `só sai o jogo que reprovar em mais de ${tol} ${tol === 1 ? 'pedra' : 'pedras'}`}.</p>
              <ul>
                {[...res.cortes].sort((a, b) => b.reprovados - a.reprovados).map((x) => (
                  <li key={x.id}>
                    <b>{x.nome}</b>
                    <span className="aviso">{x.descricao}</span>
                    <span className={x.reprovados ? 'corte' : 'corte zero'}>{x.reprovados === 0 ? 'não eliminou nenhum' : res.cortesAmostra ? `reprova ≈ ${Math.max(1, Math.round((100 * x.reprovados) / x.base))}%` : `reprovou ${fmt(x.reprovados)} de ${fmt(x.base)}`}</span>
                  </li>
                ))}
              </ul>
            </details>
          )}
          {res.total === 0 && res.filtrado && res.matrizPura > 0 && (
            <div className="alerta" role="alert">
              <b>Não utilizar filtro neste fechamento</b>
              <p>Poucas dezenas foram escolhidas: os filtros Pedras Preciosas cortaram todas as {fmt(res.matrizPura)} apostas. Gere sem filtro ou escolha mais dezenas variáveis.</p>
              <button className="btn" onClick={() => { setUsarFiltros(false); gerarCom(false); }}>Gerar sem filtro</button>
            </div>
          )}
          {!res.premium && res.truncado && <p className="aviso">No plano grátis você recebe 15 jogos sorteados entre os aprovados. <button className="btn alt" onClick={irConta}>Ver o Premium</button></p>}
          {res.premium && res.total > 1 && (
            <div className="cortar">
              <b>Quantos jogos você vai apostar?</b>
              <div className="row">
                <input type="number" inputMode="numeric" min={1} max={maxQ} placeholder={`ex.: ${Math.max(1, Math.min(maxQ, Math.round(res.total * 0.8)))}`} value={qtd} onChange={(e) => setQtd(e.target.value)} aria-label="Quantidade de jogos para sortear" />
                <button className="btn" disabled={!qtdOk || sorteando} onClick={cortar}>{sorteando ? 'Escolhendo…' : comoEscolher === 'inteligente' && !res.truncado ? 'Escolher' : 'Sortear'}</button>
              </div>
              <div className="seg" role="group" aria-label="Como escolher os jogos" style={{ marginTop: 8 }}>
                <button aria-pressed={comoEscolher === 'inteligente'} onClick={() => setComoEscolher('inteligente')}>🧠 Inteligente</button>
                <button aria-pressed={comoEscolher === 'acaso'} onClick={() => setComoEscolher('acaso')}>🎲 Ao acaso</button>
                <button className="btn alt" disabled={!parcial} onClick={() => { setSel(res.jogos); setQtd(''); }}>Fechamento completo</button>
              </div>
              {Number.isInteger(n) && n > maxQ && <p className="erro">Escolha de 1 a {maxQ.toLocaleString('pt-BR')} jogos.</p>}
              <p className="aviso">{comoEscolher === 'inteligente' && res.truncado ? 'A lista é grande demais para o aparelho: aqui a escolha é ao acaso entre todos os aprovados. ' : comoEscolher === 'inteligente' ? 'Inteligente: escolhe os jogos que equilibram as dezenas (cada uma aparece um número parecido de vezes) e espalham as combinações. ' : ''}{parcial ? `Ficaram ${lista.length.toLocaleString('pt-BR')} jogos ${comoEscolher === 'inteligente' && !res.truncado ? 'escolhidos' : 'sorteados ao acaso'} entre os ${res.total.toLocaleString('pt-BR')} aprovados.` : res.truncado ? `Para imprimir tudo, o limite é ${res.jogos.length.toLocaleString('pt-BR')} jogos por vez.` : res.matriz.startsWith('sob') ? 'Usando todos os jogos da garantia sob medida.' : 'Usando o fechamento completo.'}</p>
            </div>
          )}
          {lista.length > 0 && <div className="row" style={{ marginTop: 8 }}><span className="aviso"><b>{lista.length.toLocaleString('pt-BR')} {lista.length === 1 ? 'jogo' : 'jogos'}</b> · custo {reais(custo(lista.length))}</span></div>}
          {lista.length > 0 && <ProximoPasso copiar={copiar} />}
          <div className={`jogos ${lista.length > 12 ? 'rolagem' : ''}`}>{lista.slice(0, 500).map((j, i) => <Mini key={i} nums={j} fx={fixas} />)}</div>
          {lista.length > 500 && <p className="aviso">Mostrando os 500 primeiros na tela; copiar e imprimir usam todos.</p>}
        </div>
      )}
      {res && lista.length > 0 && <div id="passo-imprimir"><Impressao jogos={lista} info={info} /></div>}
      {res && lista.length > 0 && <div id="passo-carrinho"><EnviarCaixa jogos={lista} /></div>}
      {res && lista.length > 0 && (
        <div className="card ferramentas">
          <h2 className="passo">Confira e ajuste seus jogos</h2>
          <p className="aviso">Se você mudar os jogos aqui (Meus filtros), a lista, a impressão e o carrinho acima já usam os jogos novos.</p>
          {escolha && <VerificarGarantia jogos={lista} escolhidas={[...escolha.fixas, ...escolha.variaveis].sort((a, b) => a - b)} fixas={escolha.fixas}
            usarCompleto={!res.truncado && !res.filtrado && res.jogos.length > lista.length ? () => { setSel(res.jogos); setQtd(''); } : undefined} />}
          {lista.length > 1 && <Equalizador jogos={lista} />}
          {lista.length > 1 && <MeusFiltros jogos={lista} aplicar={(l) => setSel(l)} />}
          <Simular jogos={lista} />
        </div>
      )}
      <div id="passo-guardar"><MinhasApostas premium={premium} atual={{ cartao, meta, matriz, tol, usarFiltros, jogos: lista.length ? lista : undefined }} carregar={(a) => { setCartao(a.cartao as Estado[]); setMeta(a.meta); setMatriz(a.matriz); setTol(a.tol); setUsarFiltros(a.usarFiltros); setCoroa([]); setRes(null); setSel(a.jogos ?? null); setJogosSalvos(a.jogos ?? null); scrollTo(0, 0); }} /></div>
      {jogosSalvos && !res && <div className="card"><b>Jogos guardados ({jogosSalvos.length.toLocaleString('pt-BR')})</b><div className="jogos">{jogosSalvos.slice(0, 500).map((j, i) => <Mini key={i} nums={j} fx={fixas} />)}</div><Simular jogos={jogosSalvos} /></div>}
      {jogosSalvos && !res && <Impressao jogos={jogosSalvos} />}
      </>}
      <Aviso />
    </>
  );
}

function Equalizador({ jogos }: { jogos: number[][] }) {
  const f = frequencia(jogos), usadas = f.slice(1).filter((x) => x > 0), max = Math.max(1, ...usadas), min = usadas.length ? Math.min(...usadas) : 0;
  return (
    <section className="equalizador">
      <h3>⚖️ Equalizador: quantas vezes cada dezena aparece nos seus jogos</h3>
      <div className="eq-barras">{f.slice(1).map((v, i) => <div key={i} title={`${i + 1}: ${v} vezes`}><span style={{ height: `${(v / max) * 100}%` }} className={v === 0 ? 'zero' : ''} /><small>{String(i + 1).padStart(2, '0')}</small></div>)}</div>
      <small className="aviso">Entre as dezenas usadas, a que menos aparece está em {min} {min === 1 ? 'jogo' : 'jogos'} e a que mais aparece, em {max}. Quanto mais parecidas as barras, mais equilibrados os jogos. A escolha 🧠 Inteligente busca isso.</small>
    </section>
  );
}

// Depois de gerar: o caminho para imprimir, mandar ao carrinho, copiar ou guardar fica logo abaixo dos jogos.
function ProximoPasso({ copiar }: { copiar: () => Promise<void> }) {
  const [copiou, setCopiou] = useState(false);
  const ir = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  return (
    <div className="proximo-passo">
      <b>✅ Jogos prontos! Próximo passo:</b>
      <small>O arquivo .txt fica no cartão de impressão, logo abaixo.</small>
      <div className="pp-botoes">
        <button className="pp imprimir" onClick={() => ir('passo-imprimir')}>🖨️ Imprimir nos volantes</button>
        <button className="pp carrinho" onClick={() => ir('passo-carrinho')}>🛒 Enviar ao carrinho da CAIXA</button>
        <button className="pp copiar" onClick={() => copiar().then(() => { setCopiou(true); setTimeout(() => setCopiou(false), 2500); }).catch(() => ir('passo-imprimir'))}>{copiou ? '✔️ Copiado!' : '📋 Copiar os jogos'}</button>
        <button className="pp guardar" onClick={() => ir('passo-guardar')}>💾 Guardar</button>
      </div>
    </div>
  );
}

import { useEffect, useState } from 'react';
import { api } from './api';
import { Painel } from './telas/Painel';
import { Pergunte } from './telas/Pergunte';
import { Resultado } from './telas/Resultado';
import { Estudos } from './telas/Estudos';
import { Filtros } from './telas/Filtros';
import { Jogos } from './telas/Jogos';
import { Conta } from './telas/Conta';
import { TermoAceite } from './telas/Termo';
import { RodapeLotoVision } from './marca';

type Aba = 'painel' | 'pergunte' | 'resultado' | 'estudos' | 'filtros' | 'jogos' | 'conta';
const ICONES: Record<Aba, string> = {
  painel: 'M3 13h4v8H3z M10 8h4v13h-4z M17 3h4v18h-4z',
  pergunte: 'M4 5h16v11H9l-5 4z M8 10h.01 M12 10h.01 M16 10h.01',
  resultado: 'M4 4h16v16H4z M8 8h2v2H8z M14 8h2v2h-2z M8 14h2v2H8z M14 14h2v2h-2z',
  estudos: 'M4 20V10 M10 20V4 M16 20v-7 M22 20H2',
  filtros: 'M6 3h12l4 6-10 12L2 9z',
  jogos: 'M12 3v18 M3 12h18 M5 5l14 14 M19 5L5 19',
  conta: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M4 21c1-4 4-6 8-6s7 2 8 6',
};
const NOMES: Record<Aba, string> = { painel: 'Painel', pergunte: 'Pergunte', resultado: 'Conferir', estudos: 'Estatística e dados', filtros: 'Filtros', jogos: 'Faça seu jogo', conta: 'Conta' };

// identificador aleatório do aparelho, só para contar pessoas (não tem nome nem dado pessoal)
const visitante = (() => {
  try {
    let v = localStorage.getItem('ntp-visitante');
    if (!v) { v = crypto.randomUUID(); localStorage.setItem('ntp-visitante', v); }
    return v;
  } catch { return null; }
})();

// versão nova no ar: compara o arquivo do app carregado com o que o servidor entrega agora
const meuJs = (document.querySelector('script[type="module"][src*="assets/index-"]') as HTMLScriptElement | null)?.src.split('/').pop() ?? '';
async function temVersaoNova() {
  if (!meuJs) return false;
  try {
    const html = await (await fetch('/', { cache: 'no-store' })).text();
    const js = /assets\/(index-[^"']+\.js)/.exec(html)?.[1];
    return !!js && js !== meuJs;
  } catch { return false; }
}

function lerSessao<T>(chave: string, padrao: T): T {
  try { const v = sessionStorage.getItem(chave); return v ? (JSON.parse(v) as T) : padrao; } catch { return padrao; }
}
function gravarSessao(chave: string, v: unknown) { try { sessionStorage.setItem(chave, JSON.stringify(v)); } catch { /* sem armazenamento */ } }

export function App() {
  const [aba, setAba] = useState<Aba>(() => (location.hash.slice(1) as Aba) || 'painel');
  const [premium, setPremium] = useState(false);
  // Painel numérico do Faça seu jogo e dezenas tocadas na Estatística e dados: ficam guardados ao trocar de aba
  // (guardados também na sessão do navegador, para sobreviver ao recarregar quando entra versão nova)
  const [metaJogo, setMetaJogo] = useState<{ total: number; fixas: number } | null>(() => lerSessao('ntp-meta-jogo', null));
  const [doQuadro, setDoQuadro] = useState<number[]>(() => lerSessao('ntp-do-quadro', []));
  useEffect(() => { gravarSessao('ntp-meta-jogo', metaJogo); }, [metaJogo]);
  useEffect(() => { gravarSessao('ntp-do-quadro', doQuadro); }, [doQuadro]);
  useEffect(() => { if (location.hash.slice(1) !== aba) location.hash = aba; window.scrollTo(0, 0); }, [aba]);
  useEffect(() => { if (visitante) api.uso(visitante, aba).catch(() => {}); }, [aba]);
  useEffect(() => {
    const ao = () => { const h = location.hash.slice(1) as Aba; if (h in NOMES) setAba(h); };
    addEventListener('hashchange', ao); return () => removeEventListener('hashchange', ao);
  }, []);
  const [alerta, setAlerta] = useState('');
  useEffect(() => { api.conta().then((c) => { setPremium(c.premium); if (c.admin) vigiarAtualizacao(); }).catch(() => setPremium(false)); }, []);
  // só para a administração: avisa quando um resultado está esperando conferência
  const vigiarAtualizacao = () => {
    const checar = () => api.atualizacao().then(({ status }) => {
      const p = status?.pendentes?.[0];
      if (!p) return setAlerta('');
      const desde = new Date(p.desde).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
      const motivo = /^diverg/.test(p.motivo) ? 'uma fonte mostra dezenas diferentes da CAIXA, por segurança não foi gravado'
        : /^confer/.test(p.motivo) ? 'as fontes de conferência ainda não publicaram'
        : /^fonte oficial/.test(p.motivo) ? 'o site da CAIXA não respondeu' : p.motivo;
      setAlerta(`Resultado do concurso ${p.concurso} aguardando conferência desde ${desde}: ${motivo}. (${p.motivo})`);
    }).catch(() => {});
    checar(); setInterval(checar, 10 * 60e3);
  };
  const [nova, setNova] = useState(false);
  useEffect(() => {
    const checar = () => { temVersaoNova().then((n) => n && setNova(true)); };
    checar();
    const t = setInterval(checar, 5 * 60e3);
    const vis = () => { if (document.visibilityState === 'visible') checar(); };
    document.addEventListener('visibilitychange', vis);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', vis); };
  }, []);
  // trocar de aba já descarta o que estava na tela: se há versão nova, aproveita e carrega ela
  const irPara = (a: Aba) => { if (nova) { location.hash = a; location.reload(); } else setAba(a); };
  return (
    <>
      <header className="top">
        <img src="/icone.png" alt="" /><span className="assina"><b>Nova Tanabi</b><small>by Lotérica Nova Tanabi</small></span>{premium && <span className="badge">PREMIUM</span>}
        <span>Estudos para Lotofácil</span>
      </header>
      <nav className="nav" aria-label="Seções">
        {(Object.keys(NOMES) as Aba[]).map((a) => (
          <button key={a} className={a === 'jogos' ? 'destaque' : undefined} aria-current={aba === a ? 'page' : undefined} onClick={() => irPara(a)}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={ICONES[a]} /></svg>{NOMES[a]}
          </button>
        ))}
      </nav>
      {nova && <div className="versao-nova" role="status">Há uma versão nova do app. <button className="link" onClick={() => location.reload()}>Atualizar agora</button></div>}
      {alerta && <div className="alerta-admin" role="alert">⚠️ {alerta} <small>(só a administração vê)</small></div>}
      <main className={aba === 'jogos' ? 'largo' : undefined}>
        {aba === 'painel' && <Painel irJogos={() => setAba('jogos')} />}
        {aba === 'pergunte' && <Pergunte />}
        {aba === 'resultado' && <Resultado premium={premium} />}
        {aba === 'estudos' && <Estudos premium={premium} irConta={() => setAba('conta')} limite={metaJogo?.total ?? 15} sel={doQuadro} setSel={setDoQuadro} irJogos={() => irPara('jogos')} />}
        {aba === 'filtros' && <Filtros premium={premium} irConta={() => setAba('conta')} />}
        {aba === 'jogos' && <Jogos premium={premium} irConta={() => setAba('conta')} metaInicial={metaJogo} aoMudarMeta={setMetaJogo} doQuadro={doQuadro} limparQuadro={() => setDoQuadro([])} />}
        {aba === 'conta' && <Conta premium={premium} />}
        <RodapeLotoVision />
      </main>
      <TermoAceite />
    </>
  );
}

import { TermoTexto } from './Termo';
import { useEffect, useState } from 'react';
import { api, definirToken, temLogin, type ResumoUso, type SituacaoAtualizacao } from '../api';
import { Aviso } from '../comum';
import { SobreLotoVision } from '../marca';

const SUPORTE = 'lotericatanabi@gmail.com';
const VANTAGENS = ['Os 52 filtros exclusivos', 'Fechamento 14 pontos e matriz fechada', 'Até 20 mil jogos por geração', 'Conferência sem limite', 'Sincronização entre celular, tablet e computador'];

export function Conta({ premium }: { premium: boolean }) {
  const [codigo, setCodigo] = useState('');
  const [erro, setErro] = useState('');
  const entrar = async () => {
    try { const r = await api.entrar(codigo); definirToken(r.token); location.reload(); } catch (e) { setErro((e as Error).message); }
  };
  const [prazo, setPrazo] = useState<{ validoAte?: string; expirou?: boolean; admin?: boolean }>({});
  const [uso, setUso] = useState<ResumoUso | null>(null);
  useEffect(() => { if (temLogin()) api.conta().then((c) => { setPrazo(c); if (c.admin) api.resumoUso().then(setUso).catch(() => {}); }).catch(() => {}); }, []);
  const dataHora = (iso: string) => new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
  // o manual em PDF fica em app/public/manual.pdf; enquanto não existir, o botão mostra "em breve"
  const [temManual, setTemManual] = useState(false);
  useEffect(() => { fetch('/manual.pdf', { method: 'HEAD' }).then((r) => setTemManual(r.ok && (r.headers.get('content-type') ?? '').includes('pdf'))).catch(() => {}); }, []);
  const assunto = encodeURIComponent('Suporte - Nova Tanabi Premium');
  const corpo = encodeURIComponent(`Olá! Preciso de ajuda com o app.\n\nDescreva aqui sua dúvida ou problema:\n\n\n---\nAparelho: ${navigator.userAgent}`);
  const sair = () => { definirToken(null); location.reload(); };
  return (
    <>
      <h1>Conta</h1>
      <div className="card">
        {temLogin() ? (<>
          <div className="row"><span>Você está conectado. Plano: <b>{premium ? 'Premium' : 'Grátis'}</b></span><button className="btn alt" onClick={sair}>Sair</button></div>
          {prazo.validoAte && <p className="aviso" style={{ marginBottom: 0 }}>{prazo.expirou ? `Seu teste Premium terminou em ${dataHora(prazo.validoAte)}. Agora você está no plano Grátis.` : `Teste Premium válido até ${dataHora(prazo.validoAte)}.`}</p>}
        </>) : (
          <>
            <p style={{ marginTop: 0 }}>Versão de teste: entre com o código de convite que você recebeu da Lotérica Nova Tanabi.</p>
            <div className="row">
              <input value={codigo} onChange={(e) => setCodigo(e.target.value)} placeholder="Código de convite" autoCapitalize="characters"
                style={{ flex: 1, minWidth: 180, minHeight: 44, borderRadius: 10, border: '1px solid var(--line)', background: 'var(--card)', color: 'var(--ink)', padding: '0 12px', font: 'inherit' }} />
              <button className="btn" onClick={entrar} disabled={!codigo.trim()}>Entrar</button>
            </div>
            {erro && <p className="erro">{erro}</p>}
          </>
        )}
      </div>
      {prazo.admin && <SituacaoResultados />}
      {uso && <AcessosApp uso={uso} />}
      <div className="card ajuda">
        <h3 style={{ marginTop: 0 }}>Ajuda</h3>
        <div className="row">
          {temManual
            ? <a className="btn" href="/manual.pdf" target="_blank" rel="noopener">📘 Manual do app (PDF)</a>
            : <button className="btn" disabled>📘 Manual do app (em breve)</button>}
          <a className="btn alt" href={`mailto:${SUPORTE}?subject=${assunto}&body=${corpo}`}>✉️ Falar com o suporte</a>
        </div>
        <p className="aviso" style={{ marginBottom: 0 }}>Suporte pela Lotérica Nova Tanabi: <a href={`mailto:${SUPORTE}`}>{SUPORTE}</a></p>
      </div>
      <SobreLotoVision />
      {!premium && (
        <div className="card" style={{ borderColor: 'var(--g)' }}>
          <h3 style={{ marginTop: 0 }}>Nova Tanabi Premium</h3>
          <ul>{VANTAGENS.map((v) => <li key={v}>{v}</li>)}</ul>
          <p><b>R$ 19,90 por mês</b> ou R$ 149,90 por ano, com 7 dias grátis.</p>
          <button className="btn" disabled>Assinar (em breve)</button>
          <p className="aviso">Na versão de teste a assinatura ainda não está ativa. Preço provisório.</p>
        </div>
      )}
      <div className="card"><details className="termo"><summary>Termo de Uso</summary><TermoTexto /></details></div>
      <Aviso />
    </>
  );
}

const NOME_ABA: Record<string, string> = { painel: 'Painel', pergunte: 'Pergunte', resultado: 'Conferir', estudos: 'Estatística e dados', filtros: 'Filtros', jogos: 'Faça seu jogo', conta: 'Conta' };
const diaCurto = (d: string) => d.slice(8, 10) + '/' + d.slice(5, 7);

function AcessosApp({ uso }: { uso: ResumoUso }) {
  const hoje = uso.dias.find((d) => d.dia === uso.hoje);
  const maxAba = Math.max(1, ...uso.abas.map((a) => a.vezes));
  return (
    <div className="card uso">
      <h3 style={{ marginTop: 0 }}>Acessos ao app <small>(só a administração vê)</small></h3>
      <div className="uso-numeros">
        <div><b>{hoje?.pessoas ?? 0}</b><small>pessoas hoje</small></div>
        <div><b>{hoje?.comCodigo ?? 0}</b><small>com código hoje</small></div>
        <div><b>{uso.pessoas7}</b><small>pessoas em 7 dias</small></div>
        <div><b>{uso.pessoas30}</b><small>pessoas em 30 dias</small></div>
      </div>
      <h4>Telas mais usadas (30 dias)</h4>
      {uso.abas.length ? uso.abas.map((a) => (
        <div className="uso-barra" key={a.aba}><span>{NOME_ABA[a.aba] ?? a.aba}</span><i style={{ width: `${(a.vezes / maxAba) * 100}%` }} /><b>{a.vezes}</b></div>
      )) : <p className="aviso">Ainda sem dados.</p>}
      <h4>Por dia</h4>
      <table className="uso-tabela"><thead><tr><th>Dia</th><th>Pessoas</th><th>Com código</th><th>Telas abertas</th></tr></thead>
        <tbody>{uso.dias.slice(0, 14).map((d) => <tr key={d.dia}><td>{diaCurto(d.dia)}</td><td>{d.pessoas}</td><td>{d.comCodigo}</td><td>{d.aberturas}</td></tr>)}</tbody></table>
      <p className="aviso" style={{ marginBottom: 0 }}>Contagem anônima: cada aparelho conta como uma pessoa por dia. Não guardamos nome, IP nem código.</p>
    </div>
  );
}

function SituacaoResultados() {
  const [s, setS] = useState<SituacaoAtualizacao | null>(null);
  const [erro, setErro] = useState('');
  const carregar = () => { setErro(''); api.atualizacao().then(setS).catch((e) => setErro((e as Error).message)); };
  useEffect(carregar, []);
  const hora = (iso?: string | null) => iso ? new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : 'ainda não rodou';
  return (
    <div className="card">
      <h3 style={{ marginTop: 0 }}>Atualização dos resultados <small>(só a administração vê)</small></h3>
      {erro && <p className="erro">{erro}</p>}
      {s && <>
        <p className={s.alerta ? 'erro' : 'ok'} style={{ fontWeight: 700 }}>{s.alerta ? '⚠️ ' : '✅ '}{s.resumo}</p>
        {s.alerta && <p className="erro">{s.alerta}</p>}
        <p>Último concurso no app: <b>{s.noApp}</b> · último publicado pela CAIXA: <b>{s.ultimoOficial ?? '?'}</b><br />Última busca: <b>{hora(s.ultimaBusca)}</b></p>
        {s.pendentes.map((p) => <p key={p.concurso} className="aviso">Concurso {p.concurso} esperando desde {hora(p.desde)}. Detalhe técnico: {p.motivo}</p>)}
        <small className="aviso">A busca roda todo dia às 21h30, 22h30, 23h30, 0h30, 1h30 e 9h. A faixa vermelha no topo só aparece se o resultado não entrar até as 2h do dia seguinte ao sorteio, ou se a busca der problema.</small>
      </>}
      <div className="row" style={{ marginTop: 8 }}><button className="btn alt" onClick={carregar}>Atualizar situação</button></div>
    </div>
  );
}

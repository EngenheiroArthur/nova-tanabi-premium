import { TermoTexto } from './Termo';
import { useEffect, useState } from 'react';
import { api, definirToken, temLogin } from '../api';
import { Aviso } from '../comum';

const SUPORTE = 'lotericatanabi@gmail.com';
const VANTAGENS = ['Os 52 filtros exclusivos', 'Fechamento 14 pontos e matriz fechada', 'Até 20 mil jogos por geração', 'Conferência sem limite', 'Sincronização entre celular, tablet e computador'];

export function Conta({ premium }: { premium: boolean }) {
  const [codigo, setCodigo] = useState('');
  const [erro, setErro] = useState('');
  const entrar = async () => {
    try { const r = await api.entrar(codigo); definirToken(r.token); location.reload(); } catch (e) { setErro((e as Error).message); }
  };
  const [prazo, setPrazo] = useState<{ validoAte?: string; expirou?: boolean }>({});
  useEffect(() => { if (temLogin()) api.conta().then(setPrazo).catch(() => {}); }, []);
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

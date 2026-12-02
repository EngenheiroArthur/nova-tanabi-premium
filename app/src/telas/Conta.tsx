import { useState } from 'react';
import { api, definirToken, temLogin } from '../api';
import { Aviso } from '../comum';

const VANTAGENS = ['Os 52 filtros exclusivos', 'Fechamento 14 pontos e matriz fechada', 'Até 20 mil jogos por geração', 'Conferência sem limite', 'Sincronização entre celular, tablet e computador'];

export function Conta({ premium }: { premium: boolean }) {
  const [codigo, setCodigo] = useState('');
  const [erro, setErro] = useState('');
  const entrar = async () => {
    try { const r = await api.entrar(codigo); definirToken(r.token); location.reload(); } catch (e) { setErro((e as Error).message); }
  };
  const sair = () => { definirToken(null); location.reload(); };
  return (
    <>
      <h1>Conta</h1>
      <div className="card">
        {temLogin() ? (
          <div className="row"><span>Você está conectado. Plano: <b>{premium ? 'Premium' : 'Grátis'}</b></span><button className="btn alt" onClick={sair}>Sair</button></div>
        ) : (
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
      {!premium && (
        <div className="card" style={{ borderColor: 'var(--g)' }}>
          <h3 style={{ marginTop: 0 }}>Nova Tanabi Premium</h3>
          <ul>{VANTAGENS.map((v) => <li key={v}>{v}</li>)}</ul>
          <p><b>R$ 19,90 por mês</b> ou R$ 149,90 por ano, com 7 dias grátis.</p>
          <button className="btn" disabled>Assinar (em breve)</button>
          <p className="aviso">Na versão de teste a assinatura ainda não está ativa. Preço provisório.</p>
        </div>
      )}
      <Aviso />
    </>
  );
}

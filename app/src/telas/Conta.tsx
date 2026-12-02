import { temLogin } from '../api';
import { Aviso } from '../comum';

const VANTAGENS = ['Os 52 filtros exclusivos', 'Fechamento 14 pontos e matriz fechada', 'Até 20 mil jogos por geração', 'Conferência sem limite', 'Sincronização entre celular, tablet e computador'];

export function Conta({ premium }: { premium: boolean }) {
  return (
    <>
      <h1>Conta</h1>
      <div className="card">
        {temLogin() ? <p>Você está conectado. Plano: <b>{premium ? 'Premium' : 'Grátis'}</b></p> : <><p>Entre com seu e-mail para gerar jogos e salvar seus cartões.</p><button className="btn" disabled>Entrar (em breve)</button></>}
      </div>
      {!premium && (
        <div className="card" style={{ borderColor: 'var(--g)' }}>
          <h3 style={{ marginTop: 0 }}>Nova Tanabi Premium</h3>
          <ul>{VANTAGENS.map((v) => <li key={v}>{v}</li>)}</ul>
          <p><b>R$ 19,90 por mês</b> ou R$ 149,90 por ano, com 7 dias grátis.</p>
          <button className="btn" disabled>Assinar (em breve)</button>
          <p className="aviso">A assinatura renova automaticamente e pode ser cancelada a qualquer momento na loja (App Store ou Google Play). Preço provisório.</p>
        </div>
      )}
      <Aviso />
    </>
  );
}

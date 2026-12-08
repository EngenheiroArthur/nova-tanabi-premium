// Assinatura institucional LotoVision (complementar). Não altera nenhuma função do app.
export const CANAIS = [
  { nome: 'Portal', sub: 'lotovision.com.br', url: 'https://lotovision.com.br', d: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z M3 12h18 M12 3c2.5 2.7 3.8 5.7 3.8 9s-1.3 6.3-3.8 9c-2.5-2.7-3.8-5.7-3.8-9S9.5 5.7 12 3z' },
  { nome: 'Instagram', sub: '@lotovision.ia', url: 'https://www.instagram.com/lotovision.ia/', d: 'M7 3h10a4 4 0 0 1 4 4v10a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V7a4 4 0 0 1 4-4z M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7z M17.3 6.7h.01' },
  { nome: 'Facebook', sub: 'LotoVision', url: 'https://www.facebook.com/share/1VL1keRCio/?mibextid=wwXIfr', d: 'M14 8h3V4h-3a4 4 0 0 0-4 4v3H7v4h3v6h4v-6h3l1-4h-4V8.5c0-.3.2-.5.5-.5z' },
  { nome: 'YouTube', sub: '@lotovisionIA', url: 'https://www.youtube.com/@lotovisionIA', d: 'M3 8.5C3 6.6 4.5 5 6.5 5h11C19.4 5 21 6.6 21 8.5v7c0 1.9-1.6 3.5-3.5 3.5h-11C4.5 19 3 17.4 3 15.5z M10 9v6l5-3z' },
];
const Icone = ({ d }: { d: string }) => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>;

export function Canais({ comNome = false }: { comNome?: boolean }) {
  return (
    <div className={comNome ? 'lv-canais nomes' : 'lv-canais'}>
      {CANAIS.map((c) => (
        <a key={c.nome} href={c.url} target="_blank" rel="noopener noreferrer" aria-label={`LotoVision no ${c.nome}`} title={c.nome}>
          <Icone d={c.d} />{comNome && <span className="lv-txt"><b>{c.nome}</b><small>{c.sub}</small></span>}
        </a>
      ))}
    </div>
  );
}

// rodapé institucional discreto, no fim de todas as telas
export function RodapeLotoVision() {
  return (
    <footer className="lv-rodape">
      <img src="/marca/lotovision-horizontal.png" alt="LotoVision by Lotérica Nova Tanabi" width="150" height="47" />
      <p className="lv-slogan">Inteligência para quem sonha.</p>
      <Canais />
      <p className="lv-mini">18+ · Jogue com responsabilidade. Estatísticas não preveem sorteios.</p>
    </footer>
  );
}

// cartão "Sobre" na tela Conta
export function SobreLotoVision() {
  return (
    <div className="card lv-sobre">
      <h3 style={{ marginTop: 0 }}>Sobre o app</h3>
      <div className="lv-painel"><img src="/marca/lotovision-horizontal.png" alt="LotoVision by Lotérica Nova Tanabi" /></div>
      <p><b>Nova Tanabi Premium · Lotofácil</b> faz parte da família <b>LotoVision</b>, by Lotérica Nova Tanabi.</p>
      <p className="lv-slogan">Inteligência para quem sonha.</p>
      <p className="aviso" style={{ margin: '4px 0 8px' }}>Siga a LotoVision:</p>
      <Canais comNome />
    </div>
  );
}

import { useEffect, useState } from 'react';
import { api, type Resultado as R } from '../api';
import { Aviso, Mini, p2 } from '../comum';

export function Resultado({ premium }: { premium: boolean }) {
  const [r, setR] = useState<R | null>(null);
  const [erro, setErro] = useState('');
  const [texto, setTexto] = useState('');
  const [conf, setConf] = useState<{ jogos: number[][]; acertos: number[] } | null>(null);
  useEffect(() => { api.ultimo().then(setR).catch((e) => setErro(e.message)); }, []);
  const conferir = async () => {
    const jogos = texto.split('\n').map((l) => (l.match(/\d+/g) ?? []).map(Number).filter((n) => n >= 1 && n <= 25)).filter((j) => j.length >= 15);
    try { const c = await api.conferir(jogos, r?.concurso); setConf({ jogos, acertos: c.acertos }); setErro(''); } catch (e) { setErro((e as Error).message); }
  };
  return (
    <>
      <h1>Último resultado</h1>
      <p className="sub">O resultado é atualizado automaticamente logo após cada sorteio e conferido no site oficial da CAIXA antes de aparecer aqui.</p>
      {erro && <p className="erro">{erro}</p>}
      {r && (
        <div className="card">
          <div className="row" style={{ marginBottom: 12 }}><span className="big">{r.concurso}</span><span className="aviso">{r.data || ''}</span></div>
          <div className="balls">{Array.from({ length: 25 }, (_, i) => i + 1).map((n) => <div key={n} className={`ball ${r.dezenas.includes(n) ? 'sorteada' : ''}`} style={{ display: 'grid', placeItems: 'center' }}>{p2(n)}</div>)}</div>
        </div>
      )}
      <div className="card">
        <h3 style={{ marginTop: 0 }}>Conferir meus jogos</h3>
        <p className="aviso">Um jogo por linha, com 15 a 20 dezenas. {premium ? 'Sem limite de jogos.' : 'Até 10 jogos no plano grátis.'}</p>
        <textarea value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="01 02 03 04 05 06 07 08 09 10 11 12 13 14 15" />
        <div className="row" style={{ marginTop: 8 }}><button className="btn" onClick={conferir} disabled={!texto.trim()}>Conferir</button></div>
        {conf && r && <div className="jogos">{conf.jogos.map((j, i) => <div key={i} className="row"><Mini nums={j} on={r.dezenas} /><b style={{ color: conf.acertos[i] >= 11 ? 'var(--g)' : undefined }}>{conf.acertos[i]} pontos</b></div>)}</div>}
      </div>
      <Aviso />
    </>
  );
}

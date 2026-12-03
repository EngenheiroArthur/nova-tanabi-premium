// Verificar garantia: o que os jogos asseguram se o sorteio cair dentro das dezenas escolhidas.
import { useState } from 'react';
import { verificarGarantia, type Garantia } from '../aposta';

export function VerificarGarantia({ jogos, escolhidas }: { jogos: number[][]; escolhidas: number[] }) {
  const [r, setR] = useState<(Garantia | null)[] | null>(null);
  const [rodando, setRodando] = useState(false);
  const n = escolhidas.length;
  const rodar = () => {
    setRodando(true);
    setTimeout(() => { setR([15, 14, 13].filter((k) => k <= n).map((k) => verificarGarantia(jogos, escolhidas, k))); setRodando(false); }, 30);
  };
  return (
    <details className="garantia" onToggle={(e) => { if ((e.target as HTMLDetailsElement).open && !r) rodar(); }}>
      <summary>🔍 Verificar garantia destes jogos</summary>
      {rodando && <p className="aviso">Conferindo todas as combinações possíveis…</p>}
      {r && r.map((g, i) => {
        const k = [15, 14, 13][i];
        if (!g) return <p key={k} className="aviso">Se acertar {k} entre as suas {n}: conta grande demais para o aparelho com {jogos.length.toLocaleString('pt-BR')} jogos.</p>;
        const pct = (a: number) => Math.round(((g.dist[a] ?? 0) / g.casos) * 1000) / 10;
        return (
          <div key={k} className="garantia-linha">
            <b>Se {k === 15 ? 'as 15 sorteadas estiverem' : `${k} das sorteadas estiverem`} entre as suas {n} dezenas:</b>
            <span>garante pelo menos <b className="ouro">{g.garante} pontos</b>.</span>
            <small>{Object.keys(g.dist).map(Number).sort((a, b) => b - a).map((a) => `${a} pontos em ${pct(a).toLocaleString('pt-BR')}% dos casos`).join(' · ')} ({g.casos.toLocaleString('pt-BR')} casos conferidos)</small>
          </div>
        );
      })}
      <small className="aviso">Garantia matemática, só vale na condição descrita. Não é promessa de prêmio.</small>
    </details>
  );
}

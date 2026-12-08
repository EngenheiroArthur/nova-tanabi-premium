// "E se eu tivesse jogado isso?": confere os jogos escolhidos contra os últimos concursos.
import { useState } from 'react';
import { api } from '../api';
import { reais, simular, type Simulacao } from '../aposta';
import { Conferir } from './Conferir';

const JANELAS = [10, 25, 50, 100, 300];

export function Simular({ jogos }: { jogos: number[][] }) {
  const [janela, setJanela] = useState(50);
  const [r, setR] = useState<Simulacao | null>(null);
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState('');
  const [conferir, setConferir] = useState(false);
  const rodar = async () => {
    setCarregando(true); setErro('');
    try { const h = await api.historico(janela); setR(simular(jogos, h)); } catch (e) { setErro((e as Error).message); }
    setCarregando(false);
  };
  const de = r ? r.porConcurso[0]?.concurso : 0, ate = r ? r.porConcurso.at(-1)?.concurso : 0;
  return (
    <div className="simular">
      <h3>📈 E se você tivesse jogado estes jogos?</h3>
      <div className="row">
        <span>Nos últimos</span>
        <div className="seg" role="group" aria-label="Quantos concursos">{JANELAS.map((j) => <button key={j} aria-pressed={janela === j} onClick={() => { setJanela(j); setR(null); }}>{j}</button>)}</div>
        <span>concursos</span>
        <button className="btn" onClick={rodar} disabled={carregando}>{carregando ? 'Simulando…' : 'Simular'}</button>
        <button className="btn alt" aria-pressed={conferir} onClick={() => setConferir(!conferir)}>Conferir</button>
      </div>
      {conferir && <Conferir jogos={jogos} />}
      {erro && <p className="erro">{erro}</p>}
      {r && <>
        <p className="aviso">Os {r.jogos.toLocaleString('pt-BR')} jogos conferidos em cada um dos concursos {de} a {ate}:</p>
        <div className="sim-faixas">{[15, 14, 13, 12, 11].map((a) => <div key={a} className={a >= 14 && r.faixas[a] ? 'destaque' : ''}><b>{r.faixas[a].toLocaleString('pt-BR')}×</b><small>{a} pontos</small></div>)}</div>
        <p>Em <b>{r.com14}</b> de {r.concursos} concursos pelo menos um jogo fez 14 ou 15 pontos{r.com15 ? <>, e em <b>{r.com15}</b> fez 15</> : ''}.</p>
        <div className="sim-barras" aria-label="Melhor acerto em cada concurso">{r.porConcurso.map((c) => <span key={c.concurso} title={`Concurso ${c.concurso}: ${c.melhor} pontos`} className={`a${Math.max(10, c.melhor)}`} style={{ height: `${Math.max(8, (c.melhor - 8) * 14)}%` }} />)}</div>
        <small className="aviso">Cada barra é um concurso: a altura mostra o melhor acerto entre os seus jogos (dourado = 14 ou 15).</small>
        <p className="aviso">Só os prêmios fixos (11, 12 e 13 pontos) teriam pago <b>{reais(r.fixos)}</b>, contra um gasto de <b>{reais(r.gasto)}</b> jogando todos os concursos. Os prêmios de 14 e 15 mudam a cada concurso e não entram nessa conta. Resultado passado não garante resultado futuro.</p>
      </>}
    </div>
  );
}

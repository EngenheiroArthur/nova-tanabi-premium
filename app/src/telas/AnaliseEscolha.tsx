import { useEffect, useState } from 'react';
import { api, type Analise } from '../api';
import { Mini } from '../comum';

/** Aba auxiliar: até 50 informações sobre as dezenas escolhidas, para ver se a escolha é boa. */
export function AnaliseEscolha({ fixas, variaveis, voltar }: { fixas: number[]; variaveis: number[]; voltar: () => void }) {
  const [a, setA] = useState<Analise | null>(null);
  const [erro, setErro] = useState('');
  const chave = `${fixas.join(',')}|${variaveis.join(',')}`;
  const valida = fixas.length <= 15 && fixas.length + variaveis.length >= 15;
  useEffect(() => {
    setA(null); setErro('');
    if (!valida) return;
    api.analise(fixas, variaveis).then(setA).catch((e) => setErro((e as Error).message));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chave]);
  if (!valida) return <div className="card"><p className="erro">Escolha de 15 a 25 dezenas (no máximo 15 fixas) na aba Montar para ver a análise.</p><button className="btn alt" onClick={voltar}>Voltar para Montar</button></div>;
  return (
    <>
      <div className="card">
        <div className="row"><b>Dezenas analisadas</b></div>
        <div style={{ marginTop: 8 }}><Mini nums={[...fixas, ...variaveis].sort((x, y) => x - y)} fx={fixas} /></div>
        <p className="aviso">{a ? `${a.total} informações, até o concurso ${a.concurso}. ` : ''}Dourado = fixa. Os números do histórico mostram como a escolha teria ido no passado; não mudam a chance do próximo sorteio.</p>
      </div>
      {erro && <p className="erro">{erro}</p>}
      {!a && !erro && <p className="sub">Analisando…</p>}
      {a?.grupos.map((g) => (
        <div key={g.titulo} className="card">
          <h2 className="passo">{g.titulo}</h2>
          <ul className="infos">
            {g.itens.map((i) => (
              <li key={i.rotulo} className={i.tom ?? ''}>
                <span>{i.rotulo}</span>
                <b>{i.valor}</b>
                {i.nota && <small>{i.nota}</small>}
              </li>
            ))}
          </ul>
        </div>
      ))}
      {a && <button className="btn" onClick={voltar}>Voltar e gerar os jogos</button>}
    </>
  );
}

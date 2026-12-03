import { useEffect, useState } from 'react';
import { api, type Filtro } from '../api';

export function Filtros({ premium, irConta }: { premium: boolean; irConta: () => void }) {
  const [f, setF] = useState<Filtro[] | null>(null);
  const [erro, setErro] = useState('');
  useEffect(() => { api.filtros().then(setF).catch((e) => setErro(e.message)); }, [premium]);
  if (erro) return <p className="erro">{erro}</p>;
  if (!f) return <p className="sub">Carregando…</p>;
  const lib = f.filter((x) => x.liberado).length;
  return (
    <>
      <h1>Filtros exclusivos</h1>
      <p className="sub">Filtros criados pela Lotérica Nova Tanabi, só neste app. Em cada um você vê em quantos dos últimos {f[0]?.janela ?? 50} sorteios o resultado da CAIXA se encaixou nele.</p>
      {!premium && <div className="card row"><span>{lib} de {f.length} filtros liberados no plano grátis.</span><button className="btn" onClick={irConta}>Liberar todos</button></div>}
      <div className="card">
        {f.map((x) => (
          <div key={x.id} className="flt" style={{ opacity: x.liberado ? 1 : 0.55 }}>
            <span className="nm">{x.nome}</span>
            {x.cobertura == null ? <span className="aviso" style={{ flex: 1 }}>calibrado pelo histórico completo</span>
              : <><div className="meter"><i style={{ width: `${Math.round(x.cobertura * 100)}%` }} /></div><b style={{ width: '3em', textAlign: 'right' }}>{Math.round(x.cobertura * 100)}%</b></>}
            {!x.liberado && <span className="lock">Premium</span>}
          </div>
        ))}
      </div>
    </>
  );
}

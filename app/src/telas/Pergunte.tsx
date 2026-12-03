// "Pergunte": o cliente escreve o que quer e o app responde com contas sobre o histórico oficial.
import { useState } from 'react';
import { api, type RespostaPergunta } from '../api';

const EXEMPLOS = [
  'quero 5 dezenas fortes',
  '2 dezenas fracas dos últimos 25 concursos',
  '3 dezenas mais atrasadas',
  '5 duplas que mais saíram nos últimos 50 concursos',
  '4 dezenas ímpares quentes sem o 13',
  'quais dezenas faltam para fechar o ciclo',
];
const p2 = (d: number) => String(d).padStart(2, '0');

export function Pergunte() {
  const [texto, setTexto] = useState('');
  const [conversa, setConversa] = useState<{ pergunta: string; resposta?: RespostaPergunta; erro?: string }[]>([]);
  const [carregando, setCarregando] = useState(false);
  const [copiado, setCopiado] = useState(-1);
  const enviar = async (frase = texto) => {
    const f = frase.trim();
    if (!f || carregando) return;
    setCarregando(true); setTexto('');
    try { const r = await api.pergunta(f); setConversa((c) => [{ pergunta: f, resposta: r }, ...c].slice(0, 20)); }
    catch (e) { setConversa((c) => [{ pergunta: f, erro: (e as Error).message }, ...c]); }
    setCarregando(false);
  };
  const copiar = (i: number, ds: number[]) => { navigator.clipboard?.writeText(ds.map(p2).join(' ')); setCopiado(i); setTimeout(() => setCopiado(-1), 1500); };
  return (
    <>
      <h1>Pergunte ao app</h1>
      <p className="sub">Escreva o que você precisa e o app escolhe as dezenas fazendo as contas no histórico oficial. Diga quantas, se quer fortes, fracas ou atrasadas, e de quantos concursos.</p>
      <div className="card">
        <form className="pergunta" onSubmit={(e) => { e.preventDefault(); enviar(); }}>
          <input value={texto} onChange={(e) => setTexto(e.target.value)} maxLength={300} placeholder="Ex.: quero 5 dezenas fortes dos últimos 20 concursos" aria-label="Seu pedido" />
          <button className="btn" disabled={!texto.trim() || carregando}>{carregando ? 'Calculando…' : 'Perguntar'}</button>
        </form>
        <div className="exemplos">{EXEMPLOS.map((e) => <button key={e} className="chip" onClick={() => enviar(e)} disabled={carregando}>{e}</button>)}</div>
      </div>
      {conversa.map((c, i) => (
        <div className="card resposta" key={conversa.length - i}>
          <p className="voce">“{c.pergunta}”</p>
          {c.erro && <p className="erro">{c.erro}</p>}
          {c.resposta && <>
            <p><b>Entendi:</b> {c.resposta.entendi}.</p>
            {c.resposta.itens.length > 0 && <ol className="itens">{c.resposta.itens.map((it, j) => (
              <li key={j}><span className="mini">{it.dezenas.map((d) => <i key={d} className="on">{p2(d)}</i>)}</span> <small>{it.texto}</small></li>
            ))}</ol>}
            {c.resposta.avisos.map((a) => <p className="aviso" key={a}>{a}</p>)}
            {c.resposta.dezenas.length > 0 && <div className="row">
              <span>Dezenas: <b>{c.resposta.dezenas.map(p2).join(' ')}</b></span>
              <button className="btn alt" onClick={() => copiar(i, c.resposta!.dezenas)}>{copiado === i ? 'Copiado!' : 'Copiar'}</button>
            </div>}
          </>}
        </div>
      ))}
      <p className="aviso">As respostas são calculadas com os resultados sorteados. Servem para ajudar na sua escolha, mas ninguém consegue prever o próximo sorteio.</p>
    </>
  );
}

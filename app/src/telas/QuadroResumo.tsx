import { useEffect, useRef, useState } from 'react';
import { api, type LadoResumo, type Resumo } from '../api';
import { p2 } from '../comum';

/** Quadro de resumo do Faça seu jogo: atualiza a cada dezena marcada, com recordes e premiação no histórico. */
export function QuadroResumo({ fixas, variaveis }: { fixas: number[]; variaveis: number[] }) {
  const [r, setR] = useState<Resumo | null>(null);
  const [erro, setErro] = useState('');
  const [carregando, setCarregando] = useState(false);
  const [lado, setLado] = useState<'sel' | 'aus'>('sel');
  const [tudo, setTudo] = useState(false);
  // no celular o quadro fica no meio da tela: mostra o principal e o resto num toque
  const estreito = typeof matchMedia === 'function' && matchMedia('(max-width: 759px)').matches;
  const cache = useRef(new Map<string, Resumo>());
  const chave = `${fixas.join(',')}|${variaveis.join(',')}`;
  useEffect(() => {
    const pronto = cache.current.get(chave);
    if (pronto) { setR(pronto); setErro(''); setCarregando(false); return; }
    let vivo = true;
    setCarregando(true);
    // espera a pessoa parar de tocar um instante antes de pedir ao servidor
    const t = setTimeout(() => {
      api.resumo(fixas, variaveis)
        .then((x) => { if (cache.current.size > 60) cache.current.clear(); cache.current.set(chave, x); if (vivo) { setR(x); setErro(''); } })
        .catch((e) => { if (vivo) setErro((e as Error).message); })
        .finally(() => { if (vivo) setCarregando(false); });
    }, 350);
    return () => { vivo = false; clearTimeout(t); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chave]);

  const marcadas = fixas.length + variaveis.length;
  const atual: LadoResumo | null = r ? (lado === 'aus' && r.ausentes ? r.ausentes : r.selecionadas) : null;
  const recordes = atual?.itens.filter((i) => i.recorde) ?? [];
  const outros = atual?.itens.filter((i) => !i.recorde) ?? [];
  return (
    <section className={`quadro-resumo${carregando ? ' atualizando' : ''}`} aria-label="Quadro de resumo" aria-live="polite">
      <div className="qr-topo">
        <b className="painel-num-tit">📊 Quadro de resumo</b>
        {r && <small>até o concurso {r.concurso.toLocaleString('pt-BR')}</small>}
      </div>
      {!marcadas ? <p className="painel-num-info">Marque dezenas no volante: aqui aparecem as estatísticas do seu grupo, os recordes e se ele já teria sido premiado. Também mostra o espelho (as que ficaram de fora).</p> : <>
        <div className="seg qr-lados" role="tablist" aria-label="Qual grupo">
          <button role="tab" aria-selected={lado === 'sel'} aria-pressed={lado === 'sel'} onClick={() => setLado('sel')}>Escolhidas ({marcadas})</button>
          <button role="tab" aria-selected={lado === 'aus'} aria-pressed={lado === 'aus'} disabled={marcadas >= 25} onClick={() => setLado('aus')}>🪞 Ausentes ({25 - marcadas})</button>
        </div>
        {lado === 'aus' && atual && <p className="qr-dezenas">{atual.dezenas.map(p2).join(' ')}</p>}
        {erro && <p className="erro" style={{ margin: 0 }}>{erro}</p>}
        {!r && !erro && <p className="painel-num-info">Calculando…</p>}
        {atual && <>
          <div className="qr-premio">
            <b>🏅 Premiação no histórico</b>
            <small>{atual.premiacao}</small>
            {atual.premios.length > 0 && (
              <div className="qr-faixas">
                {atual.premios.map((p) => (
                  <div key={p.pontos} className={p.vezes ? (p.pontos >= 14 ? 'top' : 'sim') : ''} title={p.ultimo ? `Última vez: concurso ${p.ultimo}` : 'Nunca'}>
                    <span>{p.pontos} pts</span>
                    <b>{p.vezes.toLocaleString('pt-BR')}</b>
                    <small>{p.ultimo ? `últ. ${p.ultimo}` : 'nunca'}</small>
                  </div>
                ))}
              </div>
            )}
          </div>
          {recordes.length > 0 && (
            <div className="qr-recordes">
              <b>🏆 Recordes e destaques</b>
              <ul>{recordes.map((i) => <li key={i.rotulo}><span>{i.rotulo}</span><b>{i.valor}</b>{i.nota && <small>{i.nota}</small>}</li>)}</ul>
            </div>
          )}
          <ul className="qr-itens">
            {(estreito && !tudo ? outros.slice(0, 3) : outros).map((i) => <li key={i.rotulo} className={i.tom ?? ''}><span>{i.rotulo}</span><b>{i.valor}</b>{i.nota && <small>{i.nota}</small>}</li>)}
          </ul>
          {estreito && outros.length > 3 && <button className="link" onClick={() => setTudo((t) => !t)}>{tudo ? 'Mostrar menos' : `Ver mais ${outros.length - 3} estatísticas`}</button>}
          <small className="painel-num-info">Mostra o que já aconteceu; não muda a chance do próximo sorteio.</small>
        </>}
      </>}
    </section>
  );
}

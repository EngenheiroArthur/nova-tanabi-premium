import { useEffect, useState } from 'react';

// Envia os jogos escolhidos para a extensão "Nova Tanabi Premium - Enviar ao carrinho".
// A extensão guarda os jogos e, no site Loterias Online da CAIXA, marca um por um e clica em
// "Colocar no Carrinho". O app nunca vê login, senha nem pagamento do jogador.
const URL_LOTOFACIL = 'https://www.loteriasonline.caixa.gov.br/silce-web/#/lotofacil';
const ESPERA_MS = 1500;

type Resposta = { origem: 'nova-tanabi-extensao'; tipo: string; ok?: boolean; qtd?: number; recusados?: number; versao?: string };

function falarComExtensao(dados: { tipo: 'ping' } | { tipo: 'enviar'; jogos: number[][] }): Promise<Resposta | null> {
  const esperado = dados.tipo === 'ping' ? 'pong' : 'recebido';
  return new Promise((ok) => {
    const fim = setTimeout(() => { removeEventListener('message', ouvir); ok(null); }, ESPERA_MS);
    function ouvir(ev: MessageEvent) {
      const d = ev.data as Resposta;
      if (ev.source !== window || !d || d.origem !== 'nova-tanabi-extensao' || d.tipo !== esperado) return;
      clearTimeout(fim); removeEventListener('message', ouvir); ok(d);
    }
    addEventListener('message', ouvir);
    postMessage({ origem: 'nova-tanabi-app', ...dados }, location.origin);
  });
}

const extensaoInstalada = () => document.documentElement.hasAttribute('data-nova-tanabi-extensao');
const ehCelular = () => /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Macintosh/.test(navigator.userAgent));

export function EnviarCaixa({ jogos }: { jogos: number[][] }) {
  const [temExt, setTemExt] = useState(extensaoInstalada);
  const [msg, setMsg] = useState('');
  const [ajuda, setAjuda] = useState(false);
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    if (temExt) return;
    falarComExtensao({ tipo: 'ping' }).then((r) => r && setTemExt(true));
  }, [temExt]);

  const enviar = async () => {
    setMsg(''); setEnviando(true);
    const r = await falarComExtensao({ tipo: 'enviar', jogos });
    setEnviando(false);
    if (!r) { setTemExt(false); setAjuda(true); return; }
    if (!r.ok) { setMsg('Nenhum jogo válido para enviar (cada jogo precisa ter de 15 a 20 dezenas).'); return; }
    window.open(URL_LOTOFACIL, '_blank', 'noopener');
    setMsg(`${r.qtd!.toLocaleString('pt-BR')} ${r.qtd === 1 ? 'jogo entregue' : 'jogos entregues'} à extensão${r.recusados ? ` (${r.recusados} ${r.recusados === 1 ? 'ignorado' : 'ignorados'})` : ''}. Na aba da CAIXA que abriu: entre na sua conta, abra a Lotofácil e clique em "Colocar no carrinho" no quadro da Nova Tanabi. Depois confira o carrinho e pague no próprio site da CAIXA.`);
  };

  return (
    <div className="card">
      <b>Apostar pela internet</b>
      <p className="aviso" style={{ marginTop: 4 }}>
        Leva os {jogos.length.toLocaleString('pt-BR')} jogos para o carrinho do site Loterias Online da CAIXA. Você entra com a sua conta, confere e paga direto à CAIXA. O app não vende nem registra apostas.
      </p>
      {jogos.length > 100 && <p className="aviso">A CAIXA limita quantos jogos cabem no carrinho e quanto cada pessoa pode apostar por dia. Se passar do limite, o site avisa e a extensão para.</p>}
      <div className="row" style={{ marginTop: 8 }}>
        <button className="btn" onClick={enviar} disabled={enviando || !jogos.length}>{enviando ? 'Enviando…' : 'Enviar ao carrinho da CAIXA'}</button>
        <button className="btn alt" onClick={() => setAjuda((a) => !a)} aria-expanded={ajuda}>Como funciona?</button>
      </div>
      {temExt && <p className="aviso">Extensão Nova Tanabi encontrada neste navegador.</p>}
      {msg && <p className="aviso" role="status">{msg}</p>}
      {ajuda && (
        <div className="aviso" style={{ marginTop: 8 }}>
          {!temExt && <p className="erro">A extensão Nova Tanabi não foi encontrada neste navegador.</p>}
          {ehCelular() ? (
            <p>No celular e no tablet, os navegadores não aceitam esta extensão (a exceção é o Firefox para Android). Pelo celular, use <b>Baixar jogos (.txt)</b> e envie pelo computador, ou leve os volantes impressos à lotérica.</p>
          ) : (
            <ol style={{ paddingLeft: 18, margin: '6px 0' }}>
              <li>Instale a extensão <b>Nova Tanabi Premium - Enviar ao carrinho</b> no Chrome, Edge ou Firefox do computador (peça o arquivo à Lotérica Nova Tanabi enquanto a extensão não estiver nas lojas).</li>
              <li>Volte aqui e toque em <b>Enviar ao carrinho da CAIXA</b>.</li>
              <li>Na aba da CAIXA, entre na sua conta e clique em <b>Colocar no carrinho</b> no quadro roxo da Nova Tanabi.</li>
              <li>Confira o carrinho e pague no site da CAIXA.</li>
            </ol>
          )}
          <p>Sem a extensão, você também pode usar <b>Copiar</b> ou <b>Baixar jogos (.txt)</b> e colar na janelinha da extensão.</p>
        </div>
      )}
    </div>
  );
}

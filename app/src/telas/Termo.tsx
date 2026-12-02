// Termo de Uso do app. Aparece na primeira abertura (e de novo quando a versão do texto mudar)
// e fica disponível na tela Conta.
import { useState } from 'react';

const VERSAO = '2026-12-02';
const CHAVE = 'ntp-termo-aceito';

export function TermoTexto() {
  return (
    <div className="termo-texto">
      <p>Ao usar o <b>Nova Tanabi Premium · Estudos para Lotofácil</b> você declara que leu e concorda com as condições abaixo.</p>
      <ol>
        <li><b>Ferramenta de estudo.</b> O app organiza estatísticas dos resultados oficiais e monta combinações (fechamentos). Ele não prevê o resultado de nenhum sorteio. Toda loteria é jogo de sorte e <b>não existe promessa ou garantia de ganho</b>.</li>
        <li><b>"Garantia" é só matemática.</b> Quando o app fala em garantia de 14 ou 15 pontos, isso vale apenas na condição descrita (as 15 dezenas sorteadas estarem entre as escolhidas) e só para o fechamento sem corte. Com o corte dos filtros essa garantia deixa de existir. A palavra não cria nenhuma obrigação legal.</li>
        <li><b>Uso por sua conta e risco.</b> As escolhas de dezenas, valores apostados e a decisão de jogar são suas. A Lotérica Nova Tanabi não se responsabiliza por perdas, apostas não premiadas, falhas de conexão, de impressão ou do aparelho, nem por erros de uso do app.</li>
        <li><b>Confira antes de registrar.</b> Se imprimir nos volantes, use volantes atuais, confira as marcações antes de levar ao caixa e confira o bilhete impresso pelo terminal na hora. Depois de registrada, a aposta não pode ser corrigida. Vale sempre o que está no bilhete oficial.</li>
        <li><b>Não oficial.</b> Este app é independente e não tem ligação com a CAIXA. Os resultados oficiais são os divulgados pela CAIXA.</li>
        <li><b>Jogo responsável.</b> Apostas são proibidas para menores de 18 anos. Jogue só o que pode perder, sem usar dinheiro de contas e despesas. Se o jogo deixar de ser diversão, pare e procure ajuda.</li>
        <li><b>Conta e códigos.</b> Os códigos de acesso são pessoais. Os filtros exclusivos são propriedade da Lotérica Nova Tanabi e não podem ser copiados ou revendidos.</li>
        <li><b>Mudanças.</b> Este termo pode ser atualizado. Quando isso acontecer, o app pedirá um novo aceite.</li>
      </ol>
      <p className="aviso">Versão de {VERSAO.split('-').reverse().join('/')}. Dúvidas: fale com a Lotérica Nova Tanabi pelo e-mail lotericatanabi@gmail.com.</p>
    </div>
  );
}

const aceito = () => { try { return localStorage.getItem(CHAVE) === VERSAO; } catch { return false; } };

export function TermoAceite() {
  const [ok, setOk] = useState(aceito);
  const [marcou, setMarcou] = useState(false);
  if (ok) return null;
  const aceitar = () => { try { localStorage.setItem(CHAVE, VERSAO); } catch { /* sem armazenamento: pede de novo na próxima vez */ } setOk(true); };
  return (
    <div className="termo-fundo" role="dialog" aria-modal="true" aria-labelledby="termo-titulo">
      <div className="termo-caixa">
        <h2 id="termo-titulo">Termo de Uso</h2>
        <div className="termo-rolagem"><TermoTexto /></div>
        <label className="check"><input type="checkbox" checked={marcou} onChange={(e) => setMarcou(e.target.checked)} /> Tenho 18 anos ou mais, li e concordo com o Termo de Uso</label>
        <button className="btn" disabled={!marcou} onClick={aceitar} style={{ width: '100%', marginTop: 10 }}>Aceitar e continuar</button>
      </div>
    </div>
  );
}

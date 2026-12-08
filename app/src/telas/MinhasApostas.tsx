// Minhas apostas: guarda a montagem (dezenas, painel, fechamento, força) e os jogos, neste aparelho.
import { useState } from 'react';
import { apagarAposta, LIMITE_GUARDADOS, lerApostas, salvarAposta, type ApostaSalva } from '../aposta';

type Atual = Omit<ApostaSalva, 'nome' | 'quando'>;

export function MinhasApostas({ atual, carregar, premium }: { atual: Atual; carregar: (a: ApostaSalva) => void; premium: boolean }) {
  const limite = premium ? LIMITE_GUARDADOS.premium : LIMITE_GUARDADOS.gratis;
  const [lista, setLista] = useState(lerApostas);
  const [nome, setNome] = useState('');
  const [aviso, setAviso] = useState('');
  const marcadas = atual.cartao.filter((e) => e !== 0).length;
  const salvar = () => {
    const n = nome.trim() || `Aposta de ${new Date().toLocaleDateString('pt-BR')}`;
    const r = salvarAposta({ ...atual, nome: n, quando: new Date().toISOString() }, limite);
    setAviso(r ?? `"${n}" guardado neste aparelho${atual.jogos ? `, com ${atual.jogos.length.toLocaleString('pt-BR')} ${atual.jogos.length === 1 ? 'aposta' : 'apostas'}` : ''}.`);
    if (!r || !r.startsWith('No plano') && !r.startsWith('Você já tem')) setNome('');
    setLista(lerApostas());
  };
  return (
    <div className="card minhas">
      <h2 className="passo">💾 Minhas apostas</h2>
      <div className="row">
        <input value={nome} onChange={(e) => setNome(e.target.value)} maxLength={40} placeholder="Nome, ex.: Bolão de sexta" aria-label="Nome da aposta" />
        <button className="btn" onClick={salvar} disabled={marcadas < 15}>Guardar</button>
      </div>
      {marcadas < 15 && <small className="aviso">Escolha pelo menos 15 dezenas para guardar.</small>}
      <small className="aviso">{lista.length} de {limite} {limite === 1 ? 'jogo guardado' : 'jogos guardados'}{premium ? '' : ' (no Premium, até 5)'}. As apostas de cada jogo não têm limite.</small>
      {aviso && <p className="aviso">{aviso}</p>}
      {lista.length > 0 && <ul className="lista-apostas">{lista.map((a) => {
        const fx = a.cartao.filter((e) => e === 1).length, tot = a.cartao.filter((e) => e !== 0).length;
        return (
          <li key={a.nome}>
            <div><b>{a.nome}</b><small>{tot} dezenas · {fx} fixas · {a.matriz === 'colo' ? 'reduzido' : 'completo'}{a.jogos ? ` · ${a.jogos.length.toLocaleString('pt-BR')} ${a.jogos.length === 1 ? 'aposta' : 'apostas'}` : ''} · {new Date(a.quando).toLocaleDateString('pt-BR')}</small></div>
            <button className="btn alt" onClick={() => carregar(a)}>Abrir</button>
            <button className="link" onClick={() => { apagarAposta(a.nome); setLista(lerApostas()); }}>Apagar</button>
          </li>
        );
      })}</ul>}
      <small className="aviso">Suas apostas ficam salvas neste celular ou computador. Se você limpar o navegador, elas serão excluídas também, e em outro aparelho elas não aparecerão.</small>
    </div>
  );
}

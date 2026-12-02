export const p2 = (n: number) => String(n).padStart(2, '0');
export function Mini({ nums, on = [], fx = [] }: { nums: number[]; on?: number[]; fx?: number[] }) {
  return <span className="mini">{nums.map((n) => <i key={n} className={fx.includes(n) ? 'fx' : on.includes(n) ? 'on' : ''}>{p2(n)}</i>)}</span>;
}
export const Aviso = () => <p className="aviso">Os estudos e filtros reduzem a quantidade de jogos; não mudam a chance de cada jogo, que é de 1 em 3.268.760 para 15 pontos. App independente, não oficial da CAIXA. Jogue com responsabilidade, só maiores de 18 anos.</p>;

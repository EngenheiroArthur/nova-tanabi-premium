// PDF mínimo (só retângulos pretos), sem biblioteca: uma página por volante, no tamanho exato do volante.
import type { Marca } from './volante';

const PT = 72 / 25.4; // milímetro -> ponto
const n = (v: number) => (Math.round(v * 1000) / 1000).toString();

export function pdfVolantes(largura: number, altura: number, paginas: Marca[][]): Blob {
  const W = largura * PT, H = altura * PT;
  const objs: string[] = [];
  const add = (s: string) => { objs.push(s); return objs.length; };
  const catalogo = add(''), arvore = add('');
  const kids: number[] = [];
  for (const marcas of paginas) {
    const corpo = '0 g\n' + marcas.map((m) => `${n(m.x * PT)} ${n(H - (m.y + m.a) * PT)} ${n(m.l * PT)} ${n(m.a * PT)} re f`).join('\n');
    const conteudo = add(`<< /Length ${corpo.length} >>\nstream\n${corpo}\nendstream`);
    kids.push(add(`<< /Type /Page /Parent ${arvore} 0 R /MediaBox [0 0 ${n(W)} ${n(H)}] /Contents ${conteudo} 0 R /Resources << >> >>`));
  }
  objs[catalogo - 1] = `<< /Type /Catalog /Pages ${arvore} 0 R >>`;
  objs[arvore - 1] = `<< /Type /Pages /Kids [${kids.map((k) => `${k} 0 R`).join(' ')}] /Count ${kids.length} >>`;
  let pdf = '%PDF-1.4\n';
  const pos: number[] = [];
  objs.forEach((o, i) => { pos.push(pdf.length); pdf += `${i + 1} 0 obj\n${o}\nendobj\n`; });
  const xref = pdf.length;
  pdf += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n` + pos.map((p) => `${String(p).padStart(10, '0')} 00000 n \n`).join('');
  pdf += `trailer\n<< /Size ${objs.length + 1} /Root ${catalogo} 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return new Blob([pdf], { type: 'application/pdf' });
}

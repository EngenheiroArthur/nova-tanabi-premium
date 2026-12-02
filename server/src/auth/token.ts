// Verificação do token de login (JWT HS256, formato usado pelo Supabase Auth).
import { createHmac, timingSafeEqual } from 'node:crypto';

export interface Usuario { id: string; email?: string }

const b64 = (s: string) => Buffer.from(s.replace(/-/g, '+').replace(/_/g, '/'), 'base64');

export function verificarToken(token: string, segredo: string, agora = Date.now() / 1000): Usuario {
  const partes = token.split('.');
  if (partes.length !== 3) throw new Error('token malformado');
  const [h, p, s] = partes;
  const cab = JSON.parse(b64(h).toString('utf8'));
  if (cab.alg !== 'HS256') throw new Error('algoritmo não aceito');
  const esperado = createHmac('sha256', segredo).update(`${h}.${p}`).digest();
  const recebido = b64(s);
  if (recebido.length !== esperado.length || !timingSafeEqual(recebido, esperado)) throw new Error('assinatura inválida');
  const corpo = JSON.parse(b64(p).toString('utf8'));
  if (typeof corpo.exp === 'number' && corpo.exp < agora) throw new Error('token expirado');
  if (typeof corpo.sub !== 'string' || !corpo.sub) throw new Error('token sem usuário');
  return { id: corpo.sub, email: corpo.email };
}

/** Só para testes e desenvolvimento local. */
export function assinarToken(corpo: Record<string, unknown>, segredo: string): string {
  const enc = (o: unknown) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const h = enc({ alg: 'HS256', typ: 'JWT' }), p = enc(corpo);
  return `${h}.${p}.${createHmac('sha256', segredo).update(`${h}.${p}`).digest('base64url')}`;
}

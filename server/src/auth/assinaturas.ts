// Quem é Premium. A fonte da verdade é o RevenueCat, que junta Apple, Google e web;
// o webhook dele atualiza este cadastro. Armazenado em arquivo até existir o banco.
import { readFile, writeFile, rename } from 'node:fs/promises';

export interface Assinatura { premium: boolean; expiraEm: number | null; produto?: string; atualizadoEm: number }
export type Cadastro = Record<string, Assinatura>;

export class Assinaturas {
  private dados: Cadastro = {};
  private caminho?: string;
  constructor(caminho?: string) { this.caminho = caminho; }

  async carregar() {
    if (!this.caminho) return;
    try { this.dados = JSON.parse(await readFile(this.caminho, 'utf8')); } catch (e) { if ((e as NodeJS.ErrnoException).code !== 'ENOENT') throw e; }
  }

  private async salvar() {
    if (!this.caminho) return;
    await writeFile(this.caminho + '.tmp', JSON.stringify(this.dados));
    await rename(this.caminho + '.tmp', this.caminho);
  }

  ehPremium(usuario: string, agora = Date.now()): boolean {
    const a = this.dados[usuario];
    return !!a && a.premium && (a.expiraEm == null || a.expiraEm > agora);
  }

  /**
   * Evento do webhook do RevenueCat (campo `event`). app_user_id deve ser o id da conta.
   * Ativa em compras e renovações, desativa em expiração; cancelamento mantém até expirar.
   */
  async aplicarEvento(ev: { type: string; app_user_id: string; expiration_at_ms?: number | null; product_id?: string }) {
    const ativa = ['INITIAL_PURCHASE', 'RENEWAL', 'PRODUCT_CHANGE', 'UNCANCELLATION', 'NON_RENEWING_PURCHASE', 'SUBSCRIPTION_EXTENDED', 'TEMPORARY_ENTITLEMENT_GRANT'];
    const anterior = this.dados[ev.app_user_id];
    let premium = anterior?.premium ?? false;
    if (ativa.includes(ev.type)) premium = true;
    else if (ev.type === 'EXPIRATION') premium = false;
    else if (ev.type !== 'CANCELLATION' && ev.type !== 'BILLING_ISSUE') return;
    this.dados[ev.app_user_id] = {
      premium,
      expiraEm: ev.expiration_at_ms ?? anterior?.expiraEm ?? null,
      produto: ev.product_id ?? anterior?.produto,
      atualizadoEm: Date.now(),
    };
    await this.salvar();
  }
}

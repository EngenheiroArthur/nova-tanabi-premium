# Memória do projeto "Lotofacil Premium" (cópia de 17/12/2026)

Estas são as anotações que o Claude guardou durante o projeto. São notas de trabalho: confira no PC antes de agir.
Cada seção abaixo é um arquivo da memória do projeto.

---
## MEMORY.md (índice)
- Objetivo: criar do zero um aplicativo da Lotofácil para computador, celular e tablet (Android e Apple), a partir de um artefato inicial já existente.
- Repositório: github.com/EngenheiroArthur/nova-tanabi-premium (privado).
- Idioma do usuário: português.
- Antonio se diz leigo: prefere que Claude faça as criações/configurações. Primeiro teste só com opções gratuitas; assinaturas pagas só se o projeto der certo.
- Antonio quer ser sempre avisado quando cada pedido/comando terminar.
- REGRA (Antonio, 04/12): toda mudança no app só termina depois de publicada no House e verificada na versão no ar (link da internet e atalho), confirmando que o app serve a versão nova (aviso automático de versão nova ativo). Só então avisar "pronto para teste".
- LEMA (Antonio, 07/12): app sempre atualizado e no ar para os clientes. Sempre conferir se o app está apto para uso e se o link mudou; se mudou, recuperar e avisar o Antonio na hora.
- App de teste roda no PC House (link trycloudflare muda se o House reiniciar). Atalhos no desktop do Arthur e House. House protegido: acesso remoto inicia com Windows, sem suspensão, horário ativo 7h–1h.
- Suporte do app: lotericatanabi@gmail.com. Manual (PDF do Antonio, a chegar) é público, sem assinatura.
- Impressão validada (Epson L3250): app "Usar ajuste da Epson L3250", escala 100, cabeça para baixo, ajuste 0,5 → / 3,7 ↓; Foxit papel Volante Fácil, margens 0, 100%, centralizar; volante com rodapé CAIXA entrando primeiro.
- Código Premium vitalício do Edir guardado, não divulgar.

---
## convivencia-sistema-bolao (OBRIGATÓRIO)
Nos PCs Arthur e House e no mesmo OneDrive/iCloud roda o SISTEMA LOTOFÁCIL do bolão (fora deste projeto). Nunca criar/alterar/mover/apagar:
- OneDrive\Sistema Lotofacil; OneDrive\Backup Apostas Lotofacil; iCloudDrive\Lotérica\RESULTADOS
- arquivos jogos_lotofacil_*, cartao_lotofacil_*, mensagem_lotofacil_*, status_lotofacil_*, info_lotofacil_* em Downloads (PC e iCloud)
- tarefa agendada "Lotofacil - Vigia"; atalhos "Lotofacil - ..."; processos EXCEL.EXE
- pastas com "LEIA-ME - NAO MEXER (Sistema Lotofacil).txt"
Regras: este projeto só em C:\NovaTanabiPremium e OneDrive\Backup Nova Tanabi Premium (arquivo novo em nuvem vai em pasta com nome deste projeto); nunca limpar Downloads/OneDrive/iCloud em geral; PERGUNTAR ao Antonio antes de mudar algo compartilhado (config do Desktop Commander, política do PowerShell, OneDrive, iCloud, Excel, tarefas agendadas, energia/suspensão, reinício do Windows); não reiniciar/desligar PCs sem avisar.
App MegaSena Premium (outro projeto do Antonio) também roda no House: C:\MegaSenaPremium, porta 8788, tarefas "MegaSenaPremium - *". Nunca mexer neles. Todo script .ps1 deste projeto só para/liga/procura processos com 'NovaTanabiPremium' na linha de comando (nunca Stop-Process/taskkill genérico em node.exe ou cloudflared.exe). A tarefa "NovaTanabiPremium - Vigiar servidor" (vigiar.ps1, a cada 10 min) é nossa.
Motivo: o bolão depende dos PCs ligados e desses arquivos para salvar os jogos.

---
## publicacao-verificada
Toda mudança no app só está concluída depois de: push em versao-teste → rodar C:\NovaTanabiPremium\atualizar-codigo.ps1 no House → ver no fim do log "RESULTADO: tudo certo, pronto para teste" (o atualizar-codigo chama o verificar-versao.ps1, que só lê e confere que localhost:8787 e o link trycloudflare entregam o mesmo bundle recém-montado e respondem /v1/saude; também confere sem mexer que a Mega em 8788 responde). Só então avisar Antonio "pronto para teste".
O app também detecta versão nova sozinho (a cada 5 min / ao voltar; faixa amarela; troca de aba recarrega).

---
## house-link-recuperacao
- 05/12/2026: queda de energia no House. Tarefas Servidor (ao iniciar +1 min), Vigiar e Atualizar resultados são S4U (sem login, sem senha); Acesso remoto (Desktop Commander), bolão, Mega e Quina continuam só com logon.
- Processos abertos sem login (S4U, sessão 0) NÃO aparecem com linha de comando para a sessão do usuário (DC).
- iniciar.ps1 = cuidador permanente. Bate ponto a cada 15 s em C:\NovaTanabiPremium\estado\cuidador.json (pid, batida, link, servidorPid/Inicio, tunelPid). Pedidos por arquivo: estado\reiniciar-servidor, estado\reiniciar-tunel. Ao começar aproveita servidor/túnel que já respondem. Log: logs\cuidador.log.
- vigiar.ps1 (10 min) só lê o estado + HTTP: sem batida há 3 min -> liga iniciar.ps1; servidor sem responder -> pedido; link sem responder (com internet) -> pedido de link novo; refaz link.txt e OneDrive\Backup Nova Tanabi Premium\link-atual.txt. Log: logs\vigia.log.
- Para saber o link: ler estado\cuidador.json ou link.txt.
- PC Arthur: tarefa "NovaTanabiPremium - Atualizar atalho" (10 min + logon) roda C:\NovaTanabiPremium\atalho-auto.ps1, que lê link-atual.txt do OneDrive e chama C:\Users\WindowS\atalho-ntp.ps1 se o link novo responder. Log C:\NovaTanabiPremium\atalho-auto.log. Depende do OneDrive do House sincronizar (só com alguém logado no House).
- 09/12: Windows Update reiniciou o House sozinho. Política NoAutoRebootWithLoggedOnUsers=1 aplicada no House (logs\bloquear-reinicio-wu.ps1) e no Arthur (C:\NovaTanabiPremium\bloquear-reinicio-wu.ps1). Login automático: Antonio NÃO quis.
- 11/12: aprovado bloqueio forte no House (logs\bloquear-reinicio-wu-2.ps1): AUOptions=2, horário ativo 7h–1h, pausa de atualizações até 15/01/2027 06h50 (RENOVAR antes, ou instalar manualmente num horário combinado).
- No Desktop Commander, comandos inline com $_ perdem o $_: gravar .ps1 em C:\NovaTanabiPremium\logs e rodar com -File. Elevação (RunAs) passa sem janela de UAC no House.

---
## lotofacil-versao-teste (resumo)
- Versão de teste grátis no House (C:\NovaTanabiPremium; código em codigo\ via deploy key, branch versao-teste). Atualizar código: atualizar-codigo.ps1.
- Matrizes 14 pontos grandes pré-calculadas em dados\matrizes (job matrizes.ts); acima de 700 mil combinações sem cache → 409.
- Convites aceitam "validoAte" (ISO); vencido: Premium vira Grátis. Editar convites.json com UTF-8 sem BOM.
- Painel estatístico: GET /v1/painel; POST /v1/consulta; Pergunte: POST /v1/pergunta; Quadro de resumo: POST /v1/resumo; acessos: POST/GET /v1/uso.
- Atalhos 'Nova Tanabi Premium' (Chrome --app): House -> http://localhost:8787; Arthur -> link trycloudflare (atalho-ntp.ps1 -Url <link>).
- Impressão Epson L3250 acertou (volante de cabeça para baixo; Foxit papel "Volante Fácil" 8x18 cm, margens 0, 100%).
- 02/12: DC do House não sobe sozinho após reinício sem login: tarefa "NovaTanabiPremium - Acesso remoto" roda `npx.cmd -y @wonderwhy-er/desktop-commander@latest remote` no logon.
- 02/12 (PR #4 segurança): node escuta só 127.0.0.1:8787; limites por IP; backup diário 12:30 de dados\ p/ OneDrive; DC do House com allowedDirectories limitado.
- 03/12: preço da aposta em app/src/aposta.ts PRECO_APOSTA=3.5; Minhas apostas no localStorage do aparelho.
- 04/12: Quadro de resumo (app/src/telas/QuadroResumo.tsx, server/src/studies/resumo.ts).

---
## lotofacil-seguranca
- Plano de segurança: https://claude.ai/artifact/AN2P8imsTo2gxfUABpN37C. Achados: porta 8787 aberta à LAN (regra firewall Node), AnyDesk na 7070, usuário Windows é admin. Tarefa 'NovaTanabiPremium - Copia de seguranca' 12:30 -> OneDrive\Backup Nova Tanabi Premium (14 dias, sem config.json). Pendências do Antonio: 2FA no DC/AnyDesk/GitHub/Gmail; remover regra de firewall do Node (admin).

---
## lotofacil-premium-proposta
- Artefato base pessoal "Lotofácil Filtros" v1.5: https://claude.ai/artifact/KiheA3aewuQVhPTXDPZShe — NÃO alterar.
- Proposta v1 (doc): https://claude.ai/artifact/G9bQUTLusJ18eiNQgDg9wr
- Antonio é da Lotérica Nova Tanabi (lotérico, representante CAIXA); a programação dos filtros é exclusiva dela e deve ficar escondida (motor no servidor, nomes de pedras).
- Planilhas no House: 'OneDrive\Área de Trabalho\Cálculo Acerto LotoFácil.xlsx' (própria, escala ACERTOS base 2943) e 'Matrizes\MATRIZ DE ESTUDOS TRIBO DA SORTE V17 18-11.xlsb' (terceiros: proíbe reprodução/venda). Decisão: planilha própria "Planilha Nova Tanabi.xlsx" (concursos 1-3843; gerador build.py).
- API oficial servicebus2.caixa.gov.br/portaldeloterias/api/lotofacil/{n} responde do House (IP Brasil), bloqueada a partir da nuvem.
- Stack: Capacitor + React/TS, PWA. Nome "Nova Tanabi Premium", subtítulo "Estudos para Lotofácil", ícone gema roxa/dourada. Venda pelo CNPJ da lotérica.

---
## lotofacil-cronograma
- Doc: https://claude.ai/artifact/Utn9A3LtD5MZs7Xky5Vwjr. Fases dez/2026 testes → jan/2027 contas, Mercado Pago, site → fev/2027 servidor na nuvem BR, apps → mar/2027 lançamento. DECIDIDO: R$29,90/mês + anual R$197 (fundador R$147 em março). Aguarda nome do domínio.

---
## lotofacil-carrinho-caixa
- Extensão própria "Enviar ao carrinho" (Chrome/Edge/Firefox) em extensao/ (PR #5). Cópia carregada em C:\NovaTanabiPremium\extensao (Chrome: Carregar sem compactação). Teste real OK no PC Arthur em 07/12. Não funciona em celular. Pendentes: ir direto à Lotofácil depois do login, esconder botão no celular, publicar nas lojas.

---
## lotovision-marca
- Marca-mãe LotoVision ("by Lotérica Nova Tanabi", "Inteligência para quem sonha.") só como assinatura complementar; preservar cores/funções do app; backup antes; só com aprovação EXPRESSA.
- Canais: https://lotovision.com.br · Instagram lotovision.ia · YouTube @lotovisionIA.
- No ar desde 06/12 (commit ee07535). Backup antes: C:\NovaTanabiPremium\backups\antes-lotovision-2026-12-06\ e OneDrive\Backup Nova Tanabi Premium\antes-lotovision-2026-12-06\. Volta: C:\NovaTanabiPremium\voltar-antes-lotovision.ps1.

---
## filtros-auditoria
- Servidor recarrega dados\filtros.clg e acertos-base.json a cada 10 min. Resultado entra pela tarefa "Atualizar resultados" (21:30, 22:30, 23:30, 00:30, 01:30, 03:00, 05:00, 07:00, 09:00 + domingos 12:30, 13:30, 15:00, 17:00). Trocar horário exige admin: aplicar-cronograma.ps1.
- REGRAS do Antonio (12/12): este app é a REFERÊNCIA de calibragem para Mega e Quina. Só conferir e propor; nada em produção sem aprovação; toda mudança com ANTES → DEPOIS e impacto; critério ≥95% de resultados reais passam.
- Metas dos Reis: Arthur 55%, Antônio 82%, Laura 92%, Luana 96% de jogos que ficam.
- 12/12 aplicado: 48 pedras; plano grátis 16. Próxima revisão: Safira, Topázio e Amazonita no limite; Tanzanita, Zircão e Turquesa cortam menos de 0,3%.
- PDFs e scripts: filtros/conferencia-2026-12-12/ e filtros/versao-final-2026-12-12/.

---
## convites-vip
- Códigos em C:\NovaTanabiPremium\dados\convites.json (campo "validoAte"). Servidor relê a cada 10 min.
- VIP dos clientes VIP-BBE66Q, vale até 2027-01-09T23:59-03:00 (renovar antes).
- Renovar: backup em C:\NovaTanabiPremium\backups\ e reescrever (UTF-8 sem BOM). Conferir com backups\conferir-vip.ps1.
- Não mexer no NT-EUJF3S (Edir, vitalício). NT-V8AQL = Antonio, admin.

---
## contagem-acessos
- C:\NovaTanabiPremium\dados\uso.json (por dia: v = aparelhos distintos, c = códigos distintos, abas). Guarda 120 dias. Tela "Acessos ao app" (GET /v1/uso, só admin).
- 15/12/2026: 09–15/12 = 76 aparelhos distintos.

---
## guias-cliente
- guias/guia-impressao-e-exportacao-das-apostas.pdf, guias/manual-iniciante-gerar-apostas.pdf, guias/manual-iniciante-estatisticas-e-dados.pdf. Fontes para regerar em guias/manual-*-fontes/ (servidor LOCAL do repo na porta 8799, convite fictício MANUAL-DEMO; nunca usar o app no ar nem códigos reais).

---
## acompanhamento-sorteio
- Após cada sorteio, acompanhar a atualização e avisar a cada etapa; se passar do horário sem resultado, diminuir o intervalo (30, 20, 15, 10 min) e rodar atualizar.ps1 manualmente. Se o "último" da CAIXA travar, conferir api/lotofacil/{n+1}. Domingo sorteio às 11h.

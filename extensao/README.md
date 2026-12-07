# Extensão "Nova Tanabi Premium - Enviar ao carrinho"

Leva os jogos gerados no app para o carrinho do site **Loterias Online da CAIXA**
(https://www.loteriasonline.caixa.gov.br). Funciona no Chrome, Edge e Firefox do computador.

O jogador entra com a própria conta da CAIXA, confere o carrinho e paga direto à CAIXA.
A extensão **não** lê login, senha, dados da conta nem pagamento, e não chama a API da CAIXA:
ela faz no volante do site o que o jogador faria com o mouse, um jogo por vez.

## Como funciona

1. No app, tela **Jogos**, botão **Enviar ao carrinho da CAIXA**. O app entrega os jogos à
   extensão (`ponte.js`, via `postMessage`) e abre a Lotofácil no site da CAIXA.
   Sem o app, dá para colar os jogos ou abrir o `.txt` na janelinha da extensão (`popup.html`).
2. No site da CAIXA aparece um quadro roxo da Nova Tanabi (`caixa.js`). Ao clicar em
   **Colocar no carrinho**, para cada jogo: Limpar Volante, ajustar a quantidade de números
   (15 a 20), marcar as dezenas, conferir as marcadas e clicar em **Colocar no Carrinho**.
3. O jogo só sai da fila quando o site limpa o volante (inclusão aceita). Se a CAIXA mostrar
   qualquer aviso (login, limite do carrinho, horário), a extensão para e espera o jogador.

Elementos do site usados (do template `LotofacilView.html` da CAIXA, conferido em 03/12/2026):
`a#n01`…`a#n25`, `ul.escolhe-numero a.selected`, `#limparvolante`, `#aumentarnumero`,
`#diminuirnumero`, `#colocarnocarrinho`. Se a CAIXA mudar a página, ajustar `caixa.js`.

## Endereços do app

`ponte.js` só roda em `localhost`, `127.0.0.1` e `*.trycloudflare.com` (versão de teste).
Quando o app tiver domínio próprio, incluir o domínio em `content_scripts` do `manifest.json`.

## Instalar para teste (sem loja)

Nos PCs da lotérica, carregar sempre de `C:\NovaTanabiPremium\extensao` (o `atualizar-codigo.ps1` mantém essa pasta em dia no House). Não carregar da Área de Trabalho: ela fica no OneDrive e alguém pode apagar por engano.

- **Chrome/Edge:** `chrome://extensions` (ou `edge://extensions`) → ligar *Modo do desenvolvedor*
  → *Carregar sem compactação* → escolher esta pasta.
- **Firefox:** `about:debugging#/runtime/this-firefox` → *Carregar extensão temporária* →
  escolher `manifest.json` (some ao fechar o Firefox).

## Publicar nas lojas (depois)

- Chrome Web Store: taxa única de US$ 5, conta Google da lotérica.
- Microsoft Edge Add-ons: grátis.
- Firefox Add-ons (AMO): grátis.

Gerar o pacote: `./empacotar.sh` (cria `nova-tanabi-extensao-<versão>.zip`).

## Testes

`teste/teste-extensao.cjs` abre o Chromium com a extensão, simula o volante da CAIXA e confere
que jogos de 15, 16 e 18 números entram no carrinho e que a extensão para quando o site avisa.

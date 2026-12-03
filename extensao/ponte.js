// Nova Tanabi Premium - ponte entre o app e a extensão.
// Roda nas páginas do app. Só recebe jogos; nunca lê nada da página nem da conta do jogador.
(function () {
  var VERSAO = chrome.runtime.getManifest().version;
  document.documentElement.setAttribute('data-nova-tanabi-extensao', VERSAO);

  function responder(dados) {
    window.postMessage(Object.assign({ origem: 'nova-tanabi-extensao', versao: VERSAO }, dados), location.origin);
  }

  window.addEventListener('message', function (ev) {
    if (ev.source !== window || !ev.data || ev.data.origem !== 'nova-tanabi-app') return;
    if (ev.data.tipo === 'ping') { responder({ tipo: 'pong' }); return; }
    if (ev.data.tipo !== 'enviar') return;
    var r = NovaTanabi.normalizar(ev.data.jogos);
    if (!r.jogos.length) { responder({ tipo: 'recebido', ok: false, qtd: 0, recusados: r.recusados }); return; }
    NovaTanabi.gravarFila({ jogos: r.jogos, total: r.jogos.length, criado: Date.now() }).then(function () {
      responder({ tipo: 'recebido', ok: true, qtd: r.jogos.length, recusados: r.recusados });
    });
  });
})();

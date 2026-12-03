// Janelinha da extensão: guardar jogos colados ou de um .txt e abrir o site da CAIXA.
(function () {
  var URL_LOTOFACIL = 'https://www.loteriasonline.caixa.gov.br/silce-web/#/lotofacil';
  var el = function (id) { return document.getElementById(id); };
  var msg = function (t) { el('msg').textContent = t || ''; };

  function mostrarFila() {
    NovaTanabi.lerFila().then(function (f) {
      el('fila').innerHTML = f && f.jogos.length ? '<b>' + f.jogos.length + '</b> jogo(s) esperando para ir ao carrinho.' : 'Nenhum jogo esperando.';
    });
  }
  function guardar(texto) {
    var r = NovaTanabi.lerTexto(texto);
    if (!r.jogos.length) { msg('Não achei jogos válidos. Cada linha precisa ter de 15 a 20 dezenas diferentes, de 01 a 25.'); return; }
    NovaTanabi.gravarFila({ jogos: r.jogos, total: r.jogos.length, criado: Date.now() }).then(function () {
      msg(r.jogos.length + ' jogo(s) guardados' + (r.recusados ? ' (' + r.recusados + ' linha(s) ignoradas por estarem incompletas)' : '') + '. Agora abra a Lotofácil na CAIXA.');
      el('texto').value = '';
      mostrarFila();
    });
  }

  el('guardar').addEventListener('click', function () { guardar(el('texto').value); });
  el('arquivo').addEventListener('change', function (e) {
    var f = e.target.files[0];
    if (!f) return;
    f.text().then(guardar);
    e.target.value = '';
  });
  el('abrir').addEventListener('click', function () { chrome.tabs.create({ url: URL_LOTOFACIL }); window.close(); });
  el('descartar').addEventListener('click', function () { NovaTanabi.gravarFila(null).then(function () { msg('Jogos descartados.'); mostrarFila(); }); });
  mostrarFila();
})();

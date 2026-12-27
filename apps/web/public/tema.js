// Roda antes do app, para a tela não piscar no tema errado. A regra completa está em theme.ts.
(function () {
  var choice = null;
  try {
    choice = localStorage.getItem('marques:tema');
  } catch {
    /* Sem armazenamento, vale o tema padrão. */
  }
  var light =
    choice === 'light' ||
    (choice === 'system' && matchMedia('(prefers-color-scheme: light)').matches);
  if (light) document.documentElement.dataset.theme = 'light';
})();

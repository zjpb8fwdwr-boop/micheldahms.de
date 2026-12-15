// The address is put together in the browser, so simple address harvesters reading the HTML find nothing.
document.querySelectorAll('[data-u]').forEach(a => {
  const m = a.dataset.u + '@' + ['micheldahms', 'de'].join('.');
  a.href = 'mailto:' + m;
  (a.querySelector('.addr') || a).textContent = m;
});

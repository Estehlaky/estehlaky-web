// Applies language, direction and theme before first paint, to avoid a flash.
// Kept as an external file so the Content-Security-Policy can forbid inline scripts.
(function () {
  try {
    var lang = localStorage.getItem('estehlaky.lang') === 'en' ? 'en' : 'ar';
    var root = document.documentElement;
    root.lang = lang;
    root.dir = lang === 'ar' ? 'rtl' : 'ltr';
    root.dataset.theme = localStorage.getItem('estehlaky.theme') || 'system';
  } catch (e) {}
})();

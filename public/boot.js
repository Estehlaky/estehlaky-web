// Applies language, direction and theme before first paint, to avoid a flash.
// Kept as an external file so the Content-Security-Policy can forbid inline scripts.
(function () {
  try {
    var lang = localStorage.getItem('estehlaky.lang') === 'en' ? 'en' : 'ar';
    var root = document.documentElement;
    root.lang = lang;
    root.dir = lang === 'ar' ? 'rtl' : 'ltr';
    root.dataset.theme = localStorage.getItem('estehlaky.theme') || 'system';
    // The browser can fetch these while React loads. Other routes keep their own lazy chunks.
    var login = location.pathname === '/login' || location.pathname === '/';
    if (login && !sessionStorage.getItem('estehlaky.access') && !localStorage.getItem('estehlaky.session')) {
      var hints = document.querySelector('meta[name="login-modules"]');
      if (hints) hints.content.split(' ').forEach(function (path) {
        var link = document.createElement('link');
        link.rel = 'modulepreload';
        link.crossOrigin = 'anonymous';
        link.href = path;
        document.head.appendChild(link);
      });
    }
  } catch (e) {}
})();

/* GA4 init for herobase.io (G-2LFXMC315P).
 * External file: no inline script. The Google tag itself is the async
 * googletagmanager.com script tag in client/index.html. */
(function () {
  var host = location.hostname;
  if (host !== "herobase.io" && host !== "www.herobase.io") return;
  if (window.__vetsGa4Init) return;
  window.__vetsGa4Init = true;
  window.dataLayer = window.dataLayer || [];
  function gtag() { window.dataLayer.push(arguments); }
  window.gtag = window.gtag || gtag;
  window.gtag("js", new Date());
  window.gtag("config", "G-2LFXMC315P");
})();

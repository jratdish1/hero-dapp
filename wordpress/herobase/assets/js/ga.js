/* Google Analytics start-up, in a file because the site's security headers don't allow inline scripts. */
window.dataLayer = window.dataLayer || [];
function gtag() {
  window.dataLayer.push(arguments);
}
gtag("js", new Date());
gtag("config", document.currentScript.dataset.id);

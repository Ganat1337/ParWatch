// js/pwa.js
// Registers the service worker (needs https or localhost).

export function registerServiceWorker() {
  if (!("serviceWorker" in navigator)) return;

  window.addEventListener("load", () => {
    // Relative path, so it also works under /ParWatch/ on GitHub Pages.
    navigator.serviceWorker.register("./sw.js").catch((error) => {
      console.error("ParWatch: service worker registration failed.", error);
    });
  });
}

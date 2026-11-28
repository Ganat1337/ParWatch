// js/pwa.js
// Registers the service worker (needs https or localhost)
// and runs the "Install app" button.

export function registerServiceWorker() {
  if (!("serviceWorker" in navigator)) return;

  window.addEventListener("load", () => {
    // Relative path, so it also works under /ParWatch/ on GitHub Pages.
    navigator.serviceWorker.register("./sw.js").catch((error) => {
      console.error("ParWatch: service worker registration failed.", error);
    });
  });
}

/**
 * Chrome, Edge and Android give us an event we can use to open the real
 * install window. Other browsers don't, so we show the steps instead.
 */
export function setupInstallButton(button, helpDialog) {
  let installPrompt = null;

  // Already running as an installed app: nothing to install.
  const isInstalled =
    window.matchMedia("(display-mode: standalone)").matches ||
    navigator.standalone === true; // iOS
  if (isInstalled) return;

  button.hidden = false;

  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault(); // we show it when the button is clicked
    installPrompt = event;
  });

  window.addEventListener("appinstalled", () => {
    installPrompt = null;
    button.hidden = true;
    helpDialog.close();
  });

  button.addEventListener("click", async () => {
    if (!installPrompt) {
      helpDialog.showModal();
      return;
    }
    const prompt = installPrompt;
    installPrompt = null; // each event can only be used once
    prompt.prompt();
    await prompt.userChoice;
  });

  helpDialog
    .querySelector("button")
    .addEventListener("click", () => helpDialog.close());
}

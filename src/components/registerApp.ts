import { registerSW } from 'virtual:pwa-register'
import { askConfirm } from './Confirm'

/**
 * Starts the service worker: a small script the browser keeps, which stores the
 * app's files so it opens without internet. A new version waits for your OK,
 * because switching reloads the page and could interrupt a half-filled form.
 */
export function registerApp() {
  const update = registerSW({
    onNeedRefresh() {
      void askConfirm({
        title: 'A new version is ready',
        detail: 'The app reloads once. Your data stays.',
        yes: 'Update now', no: 'Later', safe: true,
      }).then((yes) => (yes ? update(true) : undefined))
    },
  })

  // Installed apps can ask the browser never to clear their data when space runs low.
  if (window.matchMedia('(display-mode: standalone)').matches) void navigator.storage?.persist?.()
}

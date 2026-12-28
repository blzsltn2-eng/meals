import { registerSW } from 'virtual:pwa-register'
import { askConfirm } from './Confirm'
import { tr } from '../lib/language'

/**
 * Starts the service worker: a small script the browser keeps, which stores the
 * app's files so it opens without internet. A new version waits for your OK,
 * because switching reloads the page and could interrupt a half-filled form.
 */
export function registerApp() {
  const update = registerSW({
    onNeedRefresh() {
      void askConfirm({
        title: tr('A new version is ready', 'Új verzió érhető el'),
        detail: tr('The app reloads once. Your data stays.', 'Az alkalmazás egyszer újratölt. Az adataid megmaradnak.'),
        yes: tr('Update now', 'Frissítés most'), no: tr('Later', 'Később'), safe: true,
      }).then((yes) => (yes ? update(true) : undefined))
    },
  })

  // Installed apps can ask the browser never to clear their data when space runs low.
  if (window.matchMedia('(display-mode: standalone)').matches) void navigator.storage?.persist?.()
}

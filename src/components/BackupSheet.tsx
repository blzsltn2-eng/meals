import { useRef, useState } from 'react'
import { createBackup, restoreBackup } from '../db/backup'
import { saveSettings, useSettings } from '../db/settings'
import { parseBackup } from '../lib/backup'
import { toDayKey } from '../lib/dates'
import { locale, tr } from '../lib/language'
import { askConfirm } from './Confirm'
import { Sheet } from './Sheet'
import { showToast } from './Toast'

const dateText = (date: number | string) =>
  new Date(date).toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric' })

const count = (list: unknown[], word: string, hungarian: string) => tr(`${list.length} ${word}${list.length === 1 ? '' : 's'}`, `${list.length} ${hungarian}`)

/** Hands over the file. Returns false if the person cancelled the share menu. */
async function deliver(file: File): Promise<boolean> {
  // An installed iPhone app can't reliably download files, but it can share them to "Save to Files".
  const onPhone = window.matchMedia('(pointer: coarse)').matches
  if (onPhone && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] })
      return true
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return false
      // Any other problem: fall through to a normal download.
    }
  }
  const url = URL.createObjectURL(file)
  const link = document.createElement('a')
  link.href = url
  link.download = file.name
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
  return true
}

export function BackupSheet({ onClose }: { onClose: () => void }) {
  const settings = useSettings()
  const picker = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)

  async function run(task: () => Promise<void>, problem: string) {
    setBusy(true)
    try {
      await task()
    } catch {
      showToast(problem)
    } finally {
      setBusy(false)
    }
  }

  const exportFile = () => run(async () => {
    const json = JSON.stringify(await createBackup(), null, 2)
    const file = new File([json], `${tr('meal-planner-backup', 'etrend-mentes')}-${toDayKey(new Date())}.json`, { type: 'application/json' })
    if (await deliver(file)) await saveSettings({ lastBackupAt: Date.now() })
  }, tr("Couldn't create the backup. Try again.", 'Nem sikerült elkészíteni a mentést. Próbáld újra.'))

  const importFile = (file: File) => run(async () => {
    const result = parseBackup(await file.text())
    if (!result.ok) return showToast(result.message)
    const { data, exportedAt } = result.backup
    const agreed = await askConfirm({
      title: tr('Replace everything here?', 'Mindent lecserélsz?'),
      detail: [
        `${tr('Backup from', 'A mentés ideje:')} ${dateText(exportedAt)}`,
        `: ${count(data.foods, 'food', 'étel')}, ${count(data.recipes, 'recipe', 'recept')}, ${count(data.logEntries, 'logged item', 'naplóbejegyzés')}. `,
        tr('Everything now in this app will be replaced.', 'Minden, ami most az alkalmazásban van, lecserélődik.'),
      ].join(''),
      yes: tr('Replace', 'Csere'),
      no: tr('Cancel', 'Mégse'),
    })
    if (!agreed) return
    await restoreBackup(result.backup)
    showToast(tr('Backup restored.', 'A mentés visszaállítva.'))
    onClose()
  }, tr("Couldn't restore the backup. Nothing was changed.", 'Nem sikerült visszaállítani a mentést. Semmi nem változott.'))

  return (
    <Sheet
      title={tr('Backup', 'Biztonsági mentés')}
      detail={settings?.lastBackupAt ? `${tr('Last export:', 'Utolsó mentés:')} ${dateText(settings.lastBackupAt)}` : tr('No backup yet', 'Még nincs mentés')}
      onClose={onClose}
    >
      <p>{tr('Your data lives only on this device. Export a backup regularly, and before you change phones.', 'Az adataid csak ezen a készüléken vannak. Készíts rendszeresen mentést, és telefoncsere előtt is.')}</p>
      <button className="btn primary" disabled={busy} onClick={exportFile}>{tr('Export backup', 'Mentés készítése')}</button>
      <button className="btn soft accent" disabled={busy} onClick={() => picker.current?.click()}>{tr('Import backup', 'Mentés visszaállítása')}</button>
      <input
        ref={picker} type="file" accept=".json,application/json" hidden aria-label={tr('Backup file', 'Mentésfájl')}
        onChange={(event) => {
          const file = event.target.files?.[0]
          event.target.value = '' // so the same file can be chosen again
          if (file) void importFile(file)
        }}
      />
      <button className="btn neutral" onClick={onClose}>{tr('Close', 'Bezárás')}</button>
    </Sheet>
  )
}

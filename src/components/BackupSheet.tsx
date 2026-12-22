import { useRef, useState } from 'react'
import { createBackup, restoreBackup } from '../db/backup'
import { saveSettings, useSettings } from '../db/settings'
import { parseBackup } from '../lib/backup'
import { toDayKey } from '../lib/dates'
import { askConfirm } from './Confirm'
import { Sheet } from './Sheet'
import { showToast } from './Toast'

const dateText = (date: number | string) =>
  new Date(date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })

const count = (list: unknown[], word: string) => `${list.length} ${word}${list.length === 1 ? '' : 's'}`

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
    const file = new File([json], `meal-planner-backup-${toDayKey(new Date())}.json`, { type: 'application/json' })
    if (await deliver(file)) await saveSettings({ lastBackupAt: Date.now() })
  }, "Couldn't create the backup. Try again.")

  const importFile = (file: File) => run(async () => {
    const result = parseBackup(await file.text())
    if (!result.ok) return showToast(result.message)
    const { data, exportedAt } = result.backup
    const agreed = await askConfirm({
      title: 'Replace everything here?',
      detail: `Backup from ${dateText(exportedAt)}: ${count(data.foods, 'food')}, ${count(data.recipes, 'recipe')}, ${count(data.logEntries, 'logged item')}. Everything now in this app will be replaced.`,
      yes: 'Replace',
      no: 'Cancel',
    })
    if (!agreed) return
    await restoreBackup(result.backup)
    showToast('Backup restored.')
    onClose()
  }, "Couldn't restore the backup. Nothing was changed.")

  return (
    <Sheet
      title="Backup"
      detail={settings?.lastBackupAt ? `Last export: ${dateText(settings.lastBackupAt)}` : 'No backup yet'}
      onClose={onClose}
    >
      <p>Your data lives only on this device. Export a backup regularly, and before you change phones.</p>
      <button className="btn primary" disabled={busy} onClick={exportFile}>Export backup</button>
      <button className="btn soft accent" disabled={busy} onClick={() => picker.current?.click()}>Import backup</button>
      <input
        ref={picker} type="file" accept=".json,application/json" hidden aria-label="Backup file"
        onChange={(event) => {
          const file = event.target.files?.[0]
          event.target.value = '' // so the same file can be chosen again
          if (file) void importFile(file)
        }}
      />
      <button className="btn neutral" onClick={onClose}>Close</button>
    </Sheet>
  )
}

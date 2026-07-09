import type { Entry, EntryFormValues } from '../types/entry'
import type { WorkshopSettings } from '../types/settings'
import { defaultSettings, normalizeSettings } from '../types/settings'
import { syncEntryToLedger, removeEntryFromLedger, clearLedger } from './ledgerService'
import { getCurrentSessionUser } from './authService'
import { loadCustomers } from './customerService'
import { emitDataChanged } from './dataEvents'
import { convertWeight, roundGoldValue } from '../utils/gold'
import { addAutomaticCashbookEntryFromEntry, deleteAutomaticCashbookEntryByLinkedEntry, updateAutomaticCashbookEntryFromEntry } from './cashbookService'

export const ENTRIES_STORAGE_KEY = 'shaibah_entries'
export const SETTINGS_STORAGE_KEY = 'shaibah_settings'

export function loadAllEntries(): Entry[] {
  if (typeof window === 'undefined') return []
  try {
    const raw = window.localStorage.getItem(ENTRIES_STORAGE_KEY)
    return raw ? (JSON.parse(raw) as Entry[]) : []
  } catch {
    return []
  }
}

export function loadEntries(): Entry[] {
  return loadAllEntries().filter((entry) => !entry.isDeleted)
}

export function saveEntries(entries: Entry[]) {
  if (typeof window === 'undefined') return
  window.localStorage.setItem(ENTRIES_STORAGE_KEY, JSON.stringify(entries))
  emitDataChanged()
}

export function loadSettings(): WorkshopSettings {
  if (typeof window === 'undefined') return defaultSettings
  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY)
    return normalizeSettings(raw ? (JSON.parse(raw) as Partial<WorkshopSettings>) : null)
  } catch {
    return defaultSettings
  }
}

export function saveSettings(settings: WorkshopSettings) {
  if (typeof window === 'undefined') return
  const normalized = normalizeSettings(settings)
  window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(normalized))
}

export function createEntry(values: EntryFormValues, settings: WorkshopSettings): Entry {
  const timestamp = new Date().toISOString()
  const actor = getCurrentSessionUser()

  let weight24k = Number(values.weight24k ?? 0)
  let weight21k = Number(values.weight21k ?? 0)
  let labourAmount = Number(values.labourAmount ?? 0)

  if (values.entryMode === 'gold' || values.entryMode === 'both') {
    if (weight24k > 0 && weight21k === 0) {
      weight21k = convertWeight(weight24k, values.formulaMethod, 'to21k')
    } else if (weight21k > 0 && weight24k === 0) {
      weight24k = convertWeight(weight21k, values.formulaMethod, 'to24k')
    }
  }

  if (values.entryMode === 'labour' || values.entryMode === 'both') {
    labourAmount = roundGoldValue(Number(values.labourWeight21k ?? 0) * Number(values.labourRate ?? 0))
  }

  let vatAmount = 0
  if (values.vatEnabled) {
    vatAmount = roundGoldValue(labourAmount * (settings.vatPercentage / 100))
  }

  const invoiceNumber = values.invoiceEnabled ? values.invoiceNumber?.trim() || '' : ''
  const grandTotal = roundGoldValue(labourAmount + vatAmount)

  return {
    id: crypto.randomUUID(),
    createdAt: timestamp,
    updatedAt: timestamp,
    enteredByName: actor?.fullName,
    enteredByUsername: actor?.username,
    enteredByRole: actor?.role,
    updatedByName: actor?.fullName,
    updatedByUsername: actor?.username,
    updatedByRole: actor?.role,
    ...values,
    invoiceEnabled: Boolean(values.invoiceEnabled),
    invoiceNumber,
    vatEnabled: Boolean(values.vatEnabled),
    vatAmount: values.vatEnabled ? vatAmount : 0,
    weight24k,
    weight21k,
    labourAmount,
    grandTotal,
  }
}

export function updateEntry(entry: Entry, values: EntryFormValues, settings: WorkshopSettings): Entry {
  const actor = getCurrentSessionUser()

  let weight24k = Number(values.weight24k ?? 0)
  let weight21k = Number(values.weight21k ?? 0)
  let labourAmount = Number(values.labourAmount ?? 0)

  if (values.entryMode === 'gold' || values.entryMode === 'both') {
    if (weight24k > 0 && weight21k === 0) {
      weight21k = convertWeight(weight24k, values.formulaMethod, 'to21k')
    } else if (weight21k > 0 && weight24k === 0) {
      weight24k = convertWeight(weight21k, values.formulaMethod, 'to24k')
    }
  }

  if (values.entryMode === 'labour' || values.entryMode === 'both') {
    labourAmount = roundGoldValue(Number(values.labourWeight21k ?? 0) * Number(values.labourRate ?? 0))
  }

  let vatAmount = 0
  if (values.vatEnabled) {
    vatAmount = roundGoldValue(labourAmount * (settings.vatPercentage / 100))
  }

  const invoiceNumber = values.invoiceEnabled ? values.invoiceNumber?.trim() || '' : ''
  const grandTotal = roundGoldValue(labourAmount + vatAmount)

  return {
    ...entry,
    ...values,
    invoiceEnabled: Boolean(values.invoiceEnabled),
    invoiceNumber,
    vatEnabled: Boolean(values.vatEnabled),
    vatAmount: values.vatEnabled ? vatAmount : 0,
    updatedByName: actor?.fullName,
    updatedByUsername: actor?.username,
    updatedByRole: actor?.role,
    weight24k,
    weight21k,
    labourAmount,
    grandTotal,
    updatedAt: new Date().toISOString(),
  }
}

function syncCashbookForEntry(entry: Entry) {
  const customer = loadCustomers().find((item) => item.id === entry.customerId)
  const customerName = customer?.fullName ?? 'Unknown customer'

  if (entry.direction === 'receive' && ['labour', 'both'].includes(entry.entryMode)) {
    const labourAmount = Number(entry.labourAmount ?? 0)
    const existing = updateAutomaticCashbookEntryFromEntry(
      {
        id: entry.id,
        customerName,
        labourAmount,
        date: entry.date,
        direction: entry.direction,
        entryMode: entry.entryMode,
      },
      customerName,
    )

    if (!existing) {
      addAutomaticCashbookEntryFromEntry(
        {
          id: entry.id,
          customerName,
          labourAmount,
          date: entry.date,
          direction: entry.direction,
          entryMode: entry.entryMode,
        },
        customerName,
      )
    }
    return
  }

  deleteAutomaticCashbookEntryByLinkedEntry(entry.id)
}

export function clearAllData() {
  if (typeof window === 'undefined') return
  window.localStorage.removeItem(ENTRIES_STORAGE_KEY)
  window.localStorage.removeItem(SETTINGS_STORAGE_KEY)
  clearLedger()
}

export function exportData() {
  const entries = loadEntries()
  const settings = loadSettings()
  return JSON.stringify({ entries, settings }, null, 2)
}

export function importData(jsonString: string) {
  try {
    const data = JSON.parse(jsonString)
    if (data.entries && Array.isArray(data.entries)) {
      saveEntries(data.entries)
    }
    if (data.settings) {
      saveSettings(data.settings)
    }
    return true
  } catch {
    return false
  }
}

export function addEntry(values: EntryFormValues, settings: WorkshopSettings): Entry {
  const entries = loadEntries()
  const entry = createEntry(values, settings)
  entries.push(entry)
  saveEntries(entries)
  syncEntryToLedger(entry)
  syncCashbookForEntry(entry)
  return entry
}

export function updateExistingEntry(entry: Entry, values: EntryFormValues, settings: WorkshopSettings): Entry {
  const entries = loadEntries()
  const updated = updateEntry(entry, values, settings)
  const index = entries.findIndex((e) => e.id === entry.id)
  if (index !== -1) {
    entries[index] = updated
  }
  saveEntries(entries)
  syncEntryToLedger(updated)
  syncCashbookForEntry(updated)
  return updated
}

export function deleteEntry(entryId: string) {
  const actor = getCurrentSessionUser()
  const entries = loadEntries()
  const nextEntries = entries.map((entry) => (entry.id === entryId ? { ...entry, isDeleted: true, deletedAt: new Date().toISOString(), deletedByName: actor?.fullName, deletedByUsername: actor?.username, deletedByRole: actor?.role } : entry))
  saveEntries(nextEntries)
  removeEntryFromLedger(entryId)
  deleteAutomaticCashbookEntryByLinkedEntry(entryId)
}

export function duplicateEntry(entryId: string, settings: WorkshopSettings): Entry | null {
  const entries = loadEntries()
  const entry = entries.find((e) => e.id === entryId)
  if (!entry) return null

  const newEntry = createEntry(entry, settings)
  entries.push(newEntry)
  saveEntries(entries)
  syncEntryToLedger(newEntry)
  return newEntry
}

export function clearAllDataWithLedger() {
  clearAllData()
  clearLedger()
}

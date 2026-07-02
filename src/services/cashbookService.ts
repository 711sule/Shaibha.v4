import { emitDataChanged } from './dataEvents'
import { getCurrentSessionUser } from './authService'
import type { CashbookEntry, CashbookEntryInput, CashbookSummary } from '../types/cashbook'

function addCashbookActivity(action: string, details: string, createdBy = 'System') {
  if (typeof window === 'undefined') return
  const entries = window.localStorage.getItem('shaibah_activity_log')
  const list = entries ? JSON.parse(entries) as Array<{ id: string; action: string; details: string; createdAt: string; createdBy?: string }> : []
  const nextEntry = {
    id: crypto.randomUUID(),
    action,
    details,
    createdAt: new Date().toISOString(),
    createdBy,
  }
  window.localStorage.setItem('shaibah_activity_log', JSON.stringify([nextEntry, ...list].slice(0, 300)))
}

const STORAGE_KEY = 'shaibah_cashbook'

function normalizeBalance(entries: CashbookEntry[]) {
  let balance = 0
  return entries
    .filter((entry) => !entry.isDeleted)
    .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
    .map((entry) => {
      balance += entry.type === 'cash-in' ? entry.amount : -entry.amount
      return { ...entry, runningBalance: balance }
    })
}

export function loadCashbookEntries(): CashbookEntry[] {
  if (typeof window === 'undefined') return []
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as CashbookEntry[]
    return parsed.filter((entry) => !entry.isDeleted)
  } catch {
    return []
  }
}

export function saveCashbookEntries(entries: CashbookEntry[]) {
  if (typeof window === 'undefined') return
  const normalized = normalizeBalance(entries)
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(normalized))
  emitDataChanged()
}

export function getCashbookSummary(entries: CashbookEntry[] = loadCashbookEntries()): CashbookSummary {
  const activeEntries = entries.filter((entry) => !entry.isDeleted)
  const sorted = [...activeEntries].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())

  let balance = 0
  let totalCashIn = 0
  let totalCashOut = 0

  sorted.forEach((entry) => {
    if (entry.type === 'cash-in') {
      totalCashIn += entry.amount
      balance += entry.amount
    } else {
      totalCashOut += entry.amount
      balance -= entry.amount
    }
  })

  return {
    entries: sorted,
    totalCashIn,
    totalCashOut,
    currentBalance: balance,
    totalEntries: sorted.length,
    dateRange: {
      startDate: sorted[0]?.date ?? null,
      endDate: sorted[sorted.length - 1]?.date ?? null,
    },
  }
}

export function createCashbookEntry(input: CashbookEntryInput): CashbookEntry {
  const actor = getCurrentSessionUser()
  const amount = Number(input.amount ?? 0)
  const timestamp = new Date().toISOString()
  const entry: CashbookEntry = {
    id: crypto.randomUUID(),
    type: input.type,
    date: input.date,
    amount,
    person: input.person,
    category: input.category,
    remark: input.remark,
    mode: input.mode,
    enteredBy: input.enteredBy || actor?.fullName || 'System',
    cashIn: input.type === 'cash-in' ? amount : 0,
    cashOut: input.type === 'cash-out' ? amount : 0,
    runningBalance: 0,
    createdAt: timestamp,
    updatedAt: timestamp,
  }
  return entry
}

export function addManualCashbookEntry(input: CashbookEntryInput) {
  const entries = loadCashbookEntries()
  const entry = createCashbookEntry(input)
  const nextEntries = [...entries, entry]
  saveCashbookEntries(nextEntries)
  addCashbookActivity('Cash In Added', `Added ${input.type === 'cash-in' ? 'cash in' : 'cash out'} entry for ${input.person || input.remark}`, input.enteredBy || 'System')
  return entry
}

export function updateCashbookEntry(entry: CashbookEntry, input: CashbookEntryInput) {
  const actor = getCurrentSessionUser()
  const amount = Number(input.amount ?? 0)
  const updated: CashbookEntry = {
    ...entry,
    date: input.date,
    amount,
    person: input.person,
    category: input.category,
    remark: input.remark,
    mode: input.mode,
    enteredBy: input.enteredBy || actor?.fullName || entry.enteredBy,
    cashIn: input.type === 'cash-in' ? amount : 0,
    cashOut: input.type === 'cash-out' ? amount : 0,
    type: input.type,
    updatedAt: new Date().toISOString(),
  }

  const entries = loadCashbookEntries()
  const nextEntries = entries.map((item) => (item.id === entry.id ? updated : item))
  saveCashbookEntries(nextEntries)
  addCashbookActivity('Cashbook Edited', `Edited ${input.type === 'cash-in' ? 'cash in' : 'cash out'} entry ${entry.id}`, input.enteredBy || entry.enteredBy || 'System')
  return updated
}

export function deleteCashbookEntry(entryId: string) {
  const entries = loadCashbookEntries()
  const nextEntries = entries.map((entry) => (entry.id === entryId ? { ...entry, isDeleted: true, deletedAt: new Date().toISOString() } : entry))
  saveCashbookEntries(nextEntries)
  addCashbookActivity('Cashbook Deleted', `Deleted cashbook entry ${entryId}`, 'System')
}

export function addAutomaticCashbookEntryFromEntry(entry: { id: string; customerName?: string; labourAmount?: number | string; date: string; direction: string; entryMode: string }, customerName: string) {
  if (entry.direction !== 'receive' || !['labour', 'both'].includes(entry.entryMode)) return null

  const entries = loadCashbookEntries()
  const existing = entries.find((item) => item.linkedEntryId === entry.id && item.isAutomatic)
  if (existing) {
    return existing
  }

  const created = createCashbookEntry({
    date: entry.date,
    type: 'cash-in',
    amount: entry.labourAmount ?? 0,
    person: customerName,
    category: 'Customer Labour',
    remark: `Labour received from customer (${customerName})`,
    mode: 'Automatic',
    enteredBy: 'System',
  })

  const nextEntry: CashbookEntry = {
    ...created,
    isAutomatic: true,
    linkedEntryId: entry.id,
  }

  const next = [...entries, nextEntry]
  saveCashbookEntries(next)
  addCashbookActivity('Cash In Added', `Automatically created cashbook entry from workshop entry ${entry.id}`, 'System')
  return nextEntry
}

export function updateAutomaticCashbookEntryFromEntry(entry: { id: string; customerName?: string; labourAmount?: number | string; date: string; direction: string; entryMode: string }, customerName: string) {
  const entries = loadCashbookEntries()
  const existing = entries.find((item) => item.linkedEntryId === entry.id && item.isAutomatic)
  if (!existing) return null
  const amount = Number(entry.labourAmount ?? 0)
  const updated = {
    ...existing,
    date: entry.date,
    amount,
    person: customerName,
    category: 'Customer Labour',
    remark: `Labour received from customer (${customerName})`,
    cashIn: amount,
    cashOut: 0,
    updatedAt: new Date().toISOString(),
  }
  const nextEntries = entries.map((item) => (item.id === existing.id ? updated : item))
  saveCashbookEntries(nextEntries)
  return updated
}

export function deleteAutomaticCashbookEntryByLinkedEntry(entryId: string) {
  const entries = loadCashbookEntries()
  const nextEntries = entries.map((item) => (item.linkedEntryId === entryId && item.isAutomatic ? { ...item, isDeleted: true, deletedAt: new Date().toISOString() } : item))
  saveCashbookEntries(nextEntries)
}

export function clearCashbookData() {
  if (typeof window === 'undefined') return
  window.localStorage.removeItem(STORAGE_KEY)
  emitDataChanged()
}

import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Download, Filter, Plus, Search, Trash2, FileText, BadgeDollarSign } from 'lucide-react'
import { jsPDF } from 'jspdf'
import { Button } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { ConfirmDialog } from '../components/ui/ConfirmDialog'
import { EmptyState } from '../components/ui/EmptyState'
import { Input } from '../components/ui/Input'
import { Modal } from '../components/ui/Modal'
import { Table } from '../components/ui/Table'
import { getCurrentSessionUser } from '../services/authService'
import { DATA_CHANGED_EVENT } from '../services/dataEvents'
import {
  addManualCashbookEntry,
  deleteCashbookEntry,
  getCashbookSummary,
  loadCashbookEntries,
  updateCashbookEntry,
} from '../services/cashbookService'
import type { CashbookEntry, CashbookEntryInput, CashbookEntryType } from '../types/cashbook'
import { formatDisplayDateTime } from '../utils/date'

const currencyFormatter = new Intl.NumberFormat('en-SA', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

function formatCurrency(value: number) {
  return `SAR ${currencyFormatter.format(value)}`
}

function getDefaultFormState(type: CashbookEntryType, enteredBy: string): CashbookEntryInput {
  return {
    date: new Date().toISOString().slice(0, 10),
    type,
    amount: '',
    person: '',
    category: '',
    remark: '',
    mode: '',
    enteredBy,
  }
}

export default function CashbookPage() {
  const [entries, setEntries] = useState<CashbookEntry[]>([])
  const [search, setSearch] = useState('')
  const [selectedType, setSelectedType] = useState<'all' | CashbookEntryType>('all')
  const [selectedCategory, setSelectedCategory] = useState('')
  const [selectedMode, setSelectedMode] = useState('')
  const [selectedEnteredBy, setSelectedEnteredBy] = useState('')
  const [selectedPerson, setSelectedPerson] = useState('')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const [isModalOpen, setModalOpen] = useState(false)
  const [selectedEntry, setSelectedEntry] = useState<CashbookEntry | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<CashbookEntry | null>(null)
  const [formState, setFormState] = useState<CashbookEntryInput>(() => getDefaultFormState('cash-in', getCurrentSessionUser()?.fullName ?? 'System'))
  const [reportType, setReportType] = useState<'all' | CashbookEntryType>('all')
  const [reportCategory, setReportCategory] = useState('')
  const [reportEnteredBy, setReportEnteredBy] = useState('')
  const [reportPerson, setReportPerson] = useState('')
  const [reportMode, setReportMode] = useState('')
  const [reportDate, setReportDate] = useState('')

  useEffect(() => {
    const syncEntries = () => {
      setEntries(loadCashbookEntries())
    }

    syncEntries()
    window.addEventListener(DATA_CHANGED_EVENT, syncEntries)
    return () => window.removeEventListener(DATA_CHANGED_EVENT, syncEntries)
  }, [])

  const summary = useMemo(() => getCashbookSummary(entries), [entries])

  const filteredEntries = useMemo(() => {
    const query = search.trim().toLowerCase()

    return entries.filter((entry) => {
      const matchesType = selectedType === 'all' || entry.type === selectedType
      const matchesCategory = !selectedCategory || entry.category.toLowerCase().includes(selectedCategory.toLowerCase())
      const matchesMode = !selectedMode || entry.mode.toLowerCase().includes(selectedMode.toLowerCase())
      const matchesEnteredBy = !selectedEnteredBy || entry.enteredBy.toLowerCase().includes(selectedEnteredBy.toLowerCase())
      const matchesPerson = !selectedPerson || entry.person.toLowerCase().includes(selectedPerson.toLowerCase())
      const matchesDateFrom = !dateFrom || entry.date >= dateFrom
      const matchesDateTo = !dateTo || entry.date <= dateTo
      const matchesQuery = !query || [entry.person, entry.remark, entry.category, entry.enteredBy, entry.mode, entry.amount.toString(), entry.date]
        .join(' ')
        .toLowerCase()
        .includes(query)

      return matchesType && matchesCategory && matchesMode && matchesEnteredBy && matchesPerson && matchesDateFrom && matchesDateTo && matchesQuery
    })
  }, [dateFrom, dateTo, entries, search, selectedCategory, selectedEnteredBy, selectedMode, selectedPerson, selectedType])

  const reportEntries = useMemo(() => {
    return filteredEntries.filter((entry) => {
      const matchesReportType = reportType === 'all' || entry.type === reportType
      const matchesReportCategory = !reportCategory || entry.category.toLowerCase().includes(reportCategory.toLowerCase())
      const matchesReportEnteredBy = !reportEnteredBy || entry.enteredBy.toLowerCase().includes(reportEnteredBy.toLowerCase())
      const matchesReportPerson = !reportPerson || entry.person.toLowerCase().includes(reportPerson.toLowerCase())
      const matchesReportMode = !reportMode || entry.mode.toLowerCase().includes(reportMode.toLowerCase())
      const matchesReportDate = !reportDate || entry.date === reportDate
      return matchesReportType && matchesReportCategory && matchesReportEnteredBy && matchesReportPerson && matchesReportMode && matchesReportDate
    })
  }, [filteredEntries, reportCategory, reportDate, reportEnteredBy, reportMode, reportPerson, reportType])

  const categoryOptions = useMemo(() => Array.from(new Set(entries.map((entry) => entry.category).filter(Boolean))).sort(), [entries])
  const modeOptions = useMemo(() => Array.from(new Set(entries.map((entry) => entry.mode).filter(Boolean))).sort(), [entries])
  const enteredByOptions = useMemo(() => Array.from(new Set(entries.map((entry) => entry.enteredBy).filter(Boolean))).sort(), [entries])
  const personOptions = useMemo(() => Array.from(new Set(entries.map((entry) => entry.person).filter(Boolean))).sort(), [entries])

  const resetForm = () => {
    setFormState(getDefaultFormState('cash-in', getCurrentSessionUser()?.fullName ?? 'System'))
  }

  const openCreate = (type: CashbookEntryType) => {
    setSelectedEntry(null)
    setFormState(getDefaultFormState(type, getCurrentSessionUser()?.fullName ?? 'System'))
    setModalOpen(true)
  }

  const openEdit = (entry: CashbookEntry) => {
    if (entry.isAutomatic) {
      return
    }
    setSelectedEntry(entry)
    setFormState({
      date: entry.date,
      type: entry.type,
      amount: entry.amount,
      person: entry.person,
      category: entry.category,
      remark: entry.remark,
      mode: entry.mode,
      enteredBy: entry.enteredBy,
    })
    setModalOpen(true)
  }

  const closeModal = () => {
    setSelectedEntry(null)
    setModalOpen(false)
    resetForm()
  }

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const payload = { ...formState, amount: Number(formState.amount) }
    if (!payload.date || !payload.person || !payload.category || !payload.remark || !payload.mode) {
      return
    }

    if (selectedEntry) {
      updateCashbookEntry(selectedEntry, payload)
    } else {
      addManualCashbookEntry(payload)
    }

    closeModal()
  }

  const handleDelete = () => {
    if (!deleteTarget) return
    deleteCashbookEntry(deleteTarget.id)
    setDeleteTarget(null)
  }

  const handleExportPdf = () => {
    const doc = new jsPDF({ orientation: 'portrait' })
    doc.setFontSize(18)
    doc.text('Shaibah Warsha Cashbook Report', 14, 16)
    doc.setFontSize(10)
    doc.text(`Date Range: ${summary.dateRange.startDate || '—'} to ${summary.dateRange.endDate || '—'}`, 14, 24)
    doc.text(`Total Cash In: ${formatCurrency(summary.totalCashIn)}`, 14, 31)
    doc.text(`Total Cash Out: ${formatCurrency(summary.totalCashOut)}`, 14, 38)
    doc.text(`Current Balance: ${formatCurrency(summary.currentBalance)}`, 14, 45)
    doc.text(`Total Entries: ${summary.totalEntries}`, 14, 52)

    let y = 64
    doc.setFontSize(9)
    const headers = ['Date', 'Type', 'Person', 'Category', 'Remark', 'Entered By', 'Mode', 'Cash In', 'Cash Out', 'Balance']
    doc.text(headers.join(' | '), 14, y)
    y += 6

    reportEntries.forEach((entry) => {
      const line = [entry.date, entry.type === 'cash-in' ? 'Cash In' : 'Cash Out', entry.person, entry.category, entry.remark, entry.enteredBy, entry.mode, entry.cashIn ? formatCurrency(entry.cashIn) : '—', entry.cashOut ? formatCurrency(entry.cashOut) : '—', formatCurrency(entry.runningBalance)]
      const text = line.join(' | ')
      if (y > 280) {
        doc.addPage()
        y = 16
      }
      doc.text(text, 14, y, { maxWidth: 180 })
      y += 6
    })

    doc.text('Generated by Shaibah Warsha', 14, 290)
    doc.text(`Generated Date & Time: ${new Date().toLocaleString()}`, 14, 296)
    doc.text(`Page 1 of 1`, 180, 296)
    doc.save('cashbook-report.pdf')
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 rounded-[28px] border border-slate-200 bg-white/95 p-6 shadow-soft sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-sm uppercase tracking-[0.3em] text-slate-500">Cashbook</p>
          <h1 className="mt-2 text-3xl font-semibold text-slate-950">Workshop cash movement</h1>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-600">
            Track cash in, cash out, running balance, and professional reports without mixing with customer ledger data.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => openCreate('cash-in')}>
            <Plus className="mr-2 h-4 w-4" />
            Add Cash In
          </Button>
          <Button variant="primary" onClick={() => openCreate('cash-out')}>
            <Plus className="mr-2 h-4 w-4" />
            Add Cash Out
          </Button>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
        {[
          { label: 'Date Range', value: `${summary.dateRange.startDate || '—'} to ${summary.dateRange.endDate || '—'}`, accent: 'text-slate-900' },
          { label: 'Total Cash In', value: formatCurrency(summary.totalCashIn), accent: 'text-emerald-700' },
          { label: 'Total Cash Out', value: formatCurrency(summary.totalCashOut), accent: 'text-rose-600' },
          { label: 'Current Cash Balance', value: formatCurrency(summary.currentBalance), accent: summary.currentBalance >= 0 ? 'text-emerald-700' : 'text-rose-600' },
          { label: 'Total Entries', value: summary.totalEntries.toString(), accent: 'text-slate-900' },
        ].map((card) => (
          <Card key={card.label} className="space-y-2">
            <p className="text-sm font-medium text-slate-500">{card.label}</p>
            <p className={`text-lg font-semibold ${card.accent}`}>{card.value}</p>
          </Card>
        ))}
      </div>

      <Card className="space-y-4">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="flex flex-1 flex-col gap-3 xl:flex-row xl:flex-wrap">
            <div className="flex items-center rounded-full border border-slate-200 bg-white px-4 py-3 text-sm text-slate-700 shadow-sm xl:min-w-[280px]">
              <Search className="mr-2 h-4 w-4 text-slate-400" />
              <input
                className="w-full bg-transparent text-sm outline-none"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search person, remark, category, mode, amount, date"
                aria-label="Search cashbook"
              />
            </div>
            <label className="grid gap-2 text-sm text-slate-700 xl:min-w-[140px]">
              <span>Type</span>
              <select value={selectedType} onChange={(event) => setSelectedType(event.target.value as 'all' | CashbookEntryType)} className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-900 outline-none">
                <option value="all">All</option>
                <option value="cash-in">Cash In</option>
                <option value="cash-out">Cash Out</option>
              </select>
            </label>
            <label className="grid gap-2 text-sm text-slate-700 xl:min-w-[180px]">
              <span>Category</span>
              <select value={selectedCategory} onChange={(event) => setSelectedCategory(event.target.value)} className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-900 outline-none">
                <option value="">All categories</option>
                {categoryOptions.map((category) => <option key={category} value={category}>{category}</option>)}
              </select>
            </label>
            <label className="grid gap-2 text-sm text-slate-700 xl:min-w-[160px]">
              <span>Mode</span>
              <select value={selectedMode} onChange={(event) => setSelectedMode(event.target.value)} className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-900 outline-none">
                <option value="">All modes</option>
                {modeOptions.map((mode) => <option key={mode} value={mode}>{mode}</option>)}
              </select>
            </label>
            <label className="grid gap-2 text-sm text-slate-700 xl:min-w-[160px]">
              <span>Entered By</span>
              <select value={selectedEnteredBy} onChange={(event) => setSelectedEnteredBy(event.target.value)} className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-900 outline-none">
                <option value="">All users</option>
                {enteredByOptions.map((user) => <option key={user} value={user}>{user}</option>)}
              </select>
            </label>
            <label className="grid gap-2 text-sm text-slate-700 xl:min-w-[140px]">
              <span>Received / Paid</span>
              <select value={selectedPerson} onChange={(event) => setSelectedPerson(event.target.value)} className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-900 outline-none">
                <option value="">All people</option>
                {personOptions.map((person) => <option key={person} value={person}>{person}</option>)}
              </select>
            </label>
            <label className="grid gap-2 text-sm text-slate-700 xl:min-w-[160px]">
              <span>Date From</span>
              <input type="date" value={dateFrom} onChange={(event) => setDateFrom(event.target.value)} className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-900 outline-none" />
            </label>
            <label className="grid gap-2 text-sm text-slate-700 xl:min-w-[160px]">
              <span>Date To</span>
              <input type="date" value={dateTo} onChange={(event) => setDateTo(event.target.value)} className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-900 outline-none" />
            </label>
          </div>
          <div className="flex items-center gap-3 text-sm text-slate-600">
            <Filter className="h-4 w-4" />
            {filteredEntries.length} result{filteredEntries.length === 1 ? '' : 's'}
          </div>
        </div>
      </Card>

      <Card className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-xl font-semibold text-slate-950">Transactions</h2>
            <p className="mt-1 text-sm text-slate-600">Professional cashbook listing with running balance and editable manual entries.</p>
          </div>
          <Button variant="outline" onClick={handleExportPdf}>
            <Download className="mr-2 h-4 w-4" />
            Export PDF
          </Button>
        </div>

        {filteredEntries.length === 0 ? (
          <EmptyState icon={<BadgeDollarSign className="h-6 w-6" />} title="No cashbook entries yet" description="Add cash in or cash out transactions to build a complete workshop cashbook." />
        ) : (
          <div className="overflow-x-auto">
            <Table headers={['Date & Time', 'Type', 'Received From / Paid To', 'Category', 'Remark', 'Entered By', 'Mode', 'Cash In', 'Cash Out', 'Running Balance']}>
              {filteredEntries.map((entry) => (
                <tr key={entry.id} className="border-b border-slate-200 last:border-b-0">
                  <td className="px-4 py-4 text-[0.95rem] font-semibold text-slate-900">{formatDisplayDateTime(entry.date)}</td>
                  <td className="px-4 py-4 text-[0.95rem] text-slate-700">{entry.type === 'cash-in' ? 'Cash In' : 'Cash Out'}</td>
                  <td className="px-4 py-4 text-[0.95rem] text-slate-700">{entry.person}</td>
                  <td className="px-4 py-4 text-[0.95rem] text-slate-700">{entry.category}</td>
                  <td className="px-4 py-4 text-[0.95rem] text-slate-700">{entry.remark}</td>
                  <td className="px-4 py-4 text-[0.95rem] text-slate-700">{entry.enteredBy}</td>
                  <td className="px-4 py-4 text-[0.95rem] text-slate-700">{entry.mode}</td>
                  <td className="px-4 py-4 text-[0.95rem] text-emerald-700">{entry.type === 'cash-in' ? formatCurrency(entry.amount) : '—'}</td>
                  <td className="px-4 py-4 text-[0.95rem] text-rose-600">{entry.type === 'cash-out' ? formatCurrency(entry.amount) : '—'}</td>
                  <td className="px-4 py-4 text-[0.95rem] font-semibold text-slate-900">{formatCurrency(entry.runningBalance)}</td>
                  <td className="px-4 py-4 text-right text-[0.95rem] text-slate-600">
                    <button className="mr-2 rounded-2xl bg-slate-100 p-2 text-slate-700 transition hover:bg-slate-200" onClick={() => openEdit(entry)} title={entry.isAutomatic ? 'Linked to workshop entry' : 'Edit'} disabled={entry.isAutomatic}>
                      ✎
                    </button>
                    <button className="rounded-2xl bg-rose-50 p-2 text-rose-600 transition hover:bg-rose-100" onClick={() => setDeleteTarget(entry)} title="Delete">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </Table>
          </div>
        )}
      </Card>

      <Card className="space-y-4">
        <div className="flex items-center gap-2 text-slate-700">
          <FileText className="h-4 w-4 text-gold" />
          <h2 className="text-lg font-semibold text-slate-950">Cashbook Reports</h2>
        </div>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-6">
          <label className="grid gap-2 text-sm text-slate-700">
            <span>Date</span>
            <input type="date" value={reportDate} onChange={(event) => setReportDate(event.target.value)} className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-900 outline-none" />
          </label>
          <label className="grid gap-2 text-sm text-slate-700">
            <span>Category</span>
            <input value={reportCategory} onChange={(event) => setReportCategory(event.target.value)} className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-900 outline-none" placeholder="Category" />
          </label>
          <label className="grid gap-2 text-sm text-slate-700">
            <span>Entered By</span>
            <input value={reportEnteredBy} onChange={(event) => setReportEnteredBy(event.target.value)} className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-900 outline-none" placeholder="Entered By" />
          </label>
          <label className="grid gap-2 text-sm text-slate-700">
            <span>Type</span>
            <select value={reportType} onChange={(event) => setReportType(event.target.value as 'all' | CashbookEntryType)} className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-900 outline-none">
              <option value="all">All</option>
              <option value="cash-in">Cash In</option>
              <option value="cash-out">Cash Out</option>
            </select>
          </label>
          <label className="grid gap-2 text-sm text-slate-700">
            <span>Received From / Paid To</span>
            <input value={reportPerson} onChange={(event) => setReportPerson(event.target.value)} className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-900 outline-none" placeholder="Person" />
          </label>
          <label className="grid gap-2 text-sm text-slate-700">
            <span>Mode</span>
            <input value={reportMode} onChange={(event) => setReportMode(event.target.value)} className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-900 outline-none" placeholder="Mode" />
          </label>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-slate-700">
                <th className="px-3 py-3">Date</th>
                <th className="px-3 py-3">Type</th>
                <th className="px-3 py-3">Person</th>
                <th className="px-3 py-3">Category</th>
                <th className="px-3 py-3">Remark</th>
                <th className="px-3 py-3">Entered By</th>
                <th className="px-3 py-3">Mode</th>
                <th className="px-3 py-3">Cash In</th>
                <th className="px-3 py-3">Cash Out</th>
              </tr>
            </thead>
            <tbody>
              {reportEntries.map((entry) => (
                <tr key={entry.id} className="border-b border-slate-100 last:border-b-0">
                  <td className="px-3 py-3">{entry.date}</td>
                  <td className="px-3 py-3">{entry.type === 'cash-in' ? 'Cash In' : 'Cash Out'}</td>
                  <td className="px-3 py-3">{entry.person}</td>
                  <td className="px-3 py-3">{entry.category}</td>
                  <td className="px-3 py-3">{entry.remark}</td>
                  <td className="px-3 py-3">{entry.enteredBy}</td>
                  <td className="px-3 py-3">{entry.mode}</td>
                  <td className="px-3 py-3 text-emerald-700">{entry.type === 'cash-in' ? formatCurrency(entry.amount) : '—'}</td>
                  <td className="px-3 py-3 text-rose-600">{entry.type === 'cash-out' ? formatCurrency(entry.amount) : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Modal open={isModalOpen} title={selectedEntry ? 'Edit Cashbook Entry' : 'Add Cashbook Entry'} description="Create or update workshop cash movement records." onClose={closeModal}>
        <form className="space-y-4" onSubmit={handleSubmit}>
          <div className="flex flex-wrap gap-2">
            {(['cash-in', 'cash-out'] as CashbookEntryType[]).map((type) => (
              <button key={type} type="button" onClick={() => setFormState((current) => ({ ...current, type }))} className={`rounded-full px-4 py-2 text-sm font-semibold ${formState.type === type ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-700'}`}>
                {type === 'cash-in' ? 'Cash In' : 'Cash Out'}
              </button>
            ))}
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <Input label="Date" type="date" value={formState.date} onChange={(event) => setFormState((current) => ({ ...current, date: event.target.value }))} />
            <Input label={formState.type === 'cash-in' ? 'Amount' : 'Amount'} type="number" min="0" step="0.01" value={String(formState.amount)} onChange={(event) => setFormState((current) => ({ ...current, amount: event.target.value }))} />
            <Input label={formState.type === 'cash-in' ? 'Received From' : 'Paid To'} value={formState.person} onChange={(event) => setFormState((current) => ({ ...current, person: event.target.value }))} />
            <Input label="Category" value={formState.category} onChange={(event) => setFormState((current) => ({ ...current, category: event.target.value }))} />
            <Input label="Mode" value={formState.mode} onChange={(event) => setFormState((current) => ({ ...current, mode: event.target.value }))} />
            <Input label="Entered By" value={formState.enteredBy} onChange={(event) => setFormState((current) => ({ ...current, enteredBy: event.target.value }))} />
          </div>
          <label className="grid gap-2 text-sm text-slate-700">
            <span>Remark</span>
            <textarea value={formState.remark} onChange={(event) => setFormState((current) => ({ ...current, remark: event.target.value }))} className="min-h-[110px] w-full rounded-2xl border border-slate-300 bg-slate-50 px-4 py-3 text-sm outline-none" placeholder="Remark" />
          </label>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={closeModal}>Cancel</Button>
            <Button type="submit">Save</Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog open={Boolean(deleteTarget)} title="Delete cashbook entry" description="This will remove the transaction and update the cashbook balance." confirmLabel="Delete" cancelLabel="Cancel" onConfirm={handleDelete} onCancel={() => setDeleteTarget(null)} />
    </div>
  )
}

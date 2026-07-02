export type CashbookEntryType = 'cash-in' | 'cash-out'

export interface CashbookEntry {
  id: string
  type: CashbookEntryType
  date: string
  amount: number
  person: string
  category: string
  remark: string
  mode: string
  enteredBy: string
  cashIn: number
  cashOut: number
  runningBalance: number
  createdAt: string
  updatedAt: string
  isDeleted?: boolean
  deletedAt?: string
  isAutomatic?: boolean
  linkedEntryId?: string
}

export interface CashbookEntryInput {
  date: string
  type: CashbookEntryType
  amount: number | string
  person: string
  category: string
  remark: string
  mode: string
  enteredBy: string
}

export interface CashbookSummary {
  entries: CashbookEntry[]
  totalCashIn: number
  totalCashOut: number
  currentBalance: number
  totalEntries: number
  dateRange: {
    startDate: string | null
    endDate: string | null
  }
}

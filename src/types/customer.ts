import { z } from 'zod'

export const customerSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name is required'),
  phoneNumber: z.string().trim().optional().or(z.literal('')),
  whatsappNumber: z.string().trim().optional().or(z.literal('')),
  address: z.string().trim().optional().or(z.literal('')),
  city: z.string().trim().optional().or(z.literal('')),
  notes: z.string().optional(),
  photo: z.string().optional(),
})

export type CustomerFormValues = z.infer<typeof customerSchema>

export interface Customer extends CustomerFormValues {
  id: string
  createdAt: string
  updatedAt: string
  createdByName?: string
  createdByUsername?: string
  createdByRole?: string
  updatedByName?: string
  updatedByUsername?: string
  updatedByRole?: string
  isDeleted?: boolean
  deletedAt?: string
  deletedByName?: string
  deletedByUsername?: string
  deletedByRole?: string
}

export interface CustomerWithLedger extends Customer {
  goldReceivedTotal: number
  goldGivenTotal: number
  labourTotal: number
  vatTotal: number
  balance: number
  totalTransactions: number
}

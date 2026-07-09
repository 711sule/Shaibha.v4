import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import type { Resolver } from 'react-hook-form'
import { X, ZoomIn } from 'lucide-react'
import { loadEntries } from '../services/entryService'
import { Button } from './ui/Button'
import { Input } from './ui/Input'
import { Textarea } from './ui/Textarea'
import { entrySchema, formulaMethods, type Entry, type EntryFormValues } from '../types/entry'
import type { Customer } from '../types/customer'
import type { WorkshopSettings } from '../types/settings'
import { useEntryForm } from '../hooks/useEntryForm'
import { useLanguage } from '../context/LanguageContext'
import { Modal } from './ui/Modal'
import { compressImageFile, formatBytes } from '../utils/imageCompression'
import { getDateInputValue } from '../utils/date'
import { ZoomableImage } from './ui/ZoomableImage'
import { convertWeight, formatGoldValue, parseGoldValue, roundGoldValue } from '../utils/gold'

interface EntryFormProps {
  entry: Entry | null
  customers: Customer[]
  settings: WorkshopSettings | null
  onSave: (values: EntryFormValues) => void
  onCancel: () => void
}

export function EntryForm({ entry, customers, settings, onSave, onCancel }: EntryFormProps) {
  const { t } = useLanguage()
  const {
    handleSubmit,
    reset,
    setValue,
    formState: { errors },
    watch,
  } = useForm<EntryFormValues>({
    resolver: zodResolver(entrySchema) as Resolver<EntryFormValues>,
    defaultValues: {
      customerId: '',
      date: getDateInputValue(),
      direction: 'receive',
      entryMode: 'gold',
      formulaMethod: 'method1',
      weight24k: 0,
      weight21k: 0,
      labourWeight21k: 0,
      labourRate: 0,
      labourAmount: 0,
      labourPaymentReceived: false,
      vatEnabled: false,
      vatAmount: 0,
      invoiceEnabled: false,
      invoiceNumber: '',
      notes: '',
      photos: [],
    },
  })

  const { formData, updateField, calculateGrandTotal } = useEntryForm(entry, settings)
  const navigate = useNavigate()

  const handleToggleFieldChange = (field: 'vatEnabled' | 'invoiceEnabled', value: boolean) => {
    if (field === 'vatEnabled') {
      updateField('vatEnabled', value)
      setValue('vatEnabled', value)
      if (!value) {
        updateField('vatAmount', 0)
        setValue('vatAmount', 0)
      }
    } else {
      updateField('invoiceEnabled', value)
      setValue('invoiceEnabled', value)
      if (!value) {
        updateField('invoiceNumber', '')
        setValue('invoiceNumber', '')
      }
    }
  }
  const [customerQuery, setCustomerQuery] = useState('')
  const [viewerOpen, setViewerOpen] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [activePhotoIndex, setActivePhotoIndex] = useState<number | null>(null)
  const [photoMeta, setPhotoMeta] = useState<Record<number, { originalSizeBytes: number; compressedSizeBytes: number }>>({})
  const customerOptions = useMemo(() => {
    const query = customerQuery.trim().toLowerCase()
    return customers.filter((customer) => {
      if (!query) return true
      return [customer.fullName, customer.phoneNumber, customer.city, customer.address].join(' ').toLowerCase().includes(query)
    })
  }, [customerQuery, customers])
  const fileInputRef = useRef<HTMLInputElement>(null)

  const entryMode = watch('entryMode')
  const invoiceEnabled = watch('invoiceEnabled')
  const weight24k = watch('weight24k')
  const weight21k = watch('weight21k')
  const labourWeight = watch('labourWeight21k')
  const labourRate = watch('labourRate')

  useEffect(() => {
    reset({
      customerId: entry?.customerId ?? '',
      date: entry?.date ?? getDateInputValue(),
      direction: entry?.direction ?? 'receive',
      entryMode: entry?.entryMode ?? 'gold',
      formulaMethod: entry?.formulaMethod ?? settings?.defaultFormula ?? 'method1',
      weight24k: entry?.weight24k ?? 0,
      weight21k: entry?.weight21k ?? 0,
      labourWeight21k: entry?.labourWeight21k ?? 0,
      labourRate: entry?.labourRate ?? 0,
      labourAmount: entry?.labourAmount ?? 0,
      labourPaymentReceived: entry?.labourPaymentReceived ?? false,
      vatEnabled: entry?.vatEnabled ?? false,
      vatAmount: entry?.vatAmount ?? 0,
      invoiceEnabled: entry?.invoiceEnabled ?? false,
      invoiceNumber: entry?.invoiceNumber ?? '',
      notes: entry?.notes ?? '',
      photos: entry?.photos ?? [],
    })
  }, [entry, settings, reset])

  const handleFieldChange = (field: keyof EntryFormValues, value: string | number | boolean | string[]) => {
    const normalizedValue = value
    const goldInputValue = typeof value === 'string' || typeof value === 'number' ? value : ''
    const selectedFormulaMethod = field === 'formulaMethod' ? (value as keyof typeof formulaMethods) : (formData.formulaMethod as keyof typeof formulaMethods)

    let nextWeight24k = formData.weight24k
    let nextWeight21k = formData.weight21k
    let nextLabourAmount = formData.labourAmount

    if (field === 'weight24k') {
      const parsedValue = parseGoldValue(goldInputValue)
      nextWeight21k = parsedValue > 0 ? String(convertWeight(parsedValue, selectedFormulaMethod ?? 'method1', 'to21k')) : ''
      nextWeight24k = typeof normalizedValue === 'string' || typeof normalizedValue === 'number' ? normalizedValue : ''
    } else if (field === 'weight21k') {
      const parsedValue = parseGoldValue(goldInputValue)
      nextWeight24k = parsedValue > 0 ? String(convertWeight(parsedValue, selectedFormulaMethod ?? 'method1', 'to24k')) : ''
      nextWeight21k = typeof normalizedValue === 'string' || typeof normalizedValue === 'number' ? normalizedValue : ''
    } else if (field === 'formulaMethod') {
      const current24k = parseGoldValue(formData.weight24k)
      const current21k = parseGoldValue(formData.weight21k)
      if (current24k > 0) {
        nextWeight21k = String(convertWeight(current24k, selectedFormulaMethod ?? 'method1', 'to21k'))
      } else if (current21k > 0) {
        nextWeight24k = String(convertWeight(current21k, selectedFormulaMethod ?? 'method1', 'to24k'))
      }
    } else if (field === 'labourWeight21k' || field === 'labourRate') {
      const labourWeight = parseGoldValue(field === 'labourWeight21k' ? goldInputValue : formData.labourWeight21k)
      const labourRate = parseGoldValue(field === 'labourRate' ? goldInputValue : formData.labourRate)
      nextLabourAmount = labourWeight > 0 && labourRate > 0 ? String(roundGoldValue(labourWeight * labourRate)) : ''
    }

    updateField(field as keyof EntryFormValues, normalizedValue as never)
    setValue(field as keyof EntryFormValues, normalizedValue as never)

    if (field === 'weight24k' || field === 'weight21k' || field === 'formulaMethod') {
      setValue('weight24k', nextWeight24k as never)
      setValue('weight21k', nextWeight21k as never)
      if (formData.entryMode === 'both') {
        setValue('labourWeight21k', nextWeight21k as never)
      }
    }

    if (field === 'labourWeight21k' || field === 'labourRate') {
      setValue('labourAmount', nextLabourAmount as never)
    }
  }

  const generateInvoiceNumber = () => {
    const entries = loadEntries()
    const usedNumbers = entries
      .map((item) => item.invoiceNumber)
      .filter((value): value is string => typeof value === 'string' && /^INV-\d+$/.test(value))
      .map((value) => Number(value.replace('INV-', '')))

    const next = usedNumbers.length ? Math.max(...usedNumbers) + 1 : 1
    return `INV-${String(next).padStart(4, '0')}`
  }

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files
    if (!files) return

    const uploads = await Promise.all(Array.from(files).map(async (file) => {
      const result = await compressImageFile(file)
      return {
        dataUrl: result.dataUrl,
        meta: { originalSizeBytes: result.originalSizeBytes, compressedSizeBytes: result.compressedSizeBytes },
      }
    }))

    const nextPhotos = [...(formData.photos || []), ...uploads.map((item) => item.dataUrl)]
    updateField('photos', nextPhotos)

    setPhotoMeta((current) => {
      const next = { ...current }
      uploads.forEach((item, index) => {
        next[(formData.photos?.length ?? 0) + index] = item.meta
      })
      return next
    })
  }

  const removePhoto = (index: number) => {
    const updated = formData.photos?.filter((_, i) => i !== index) || []
    updateField('photos', updated)
    setPhotoMeta((current) => {
      const next = { ...current }
      delete next[index]
      return next
    })
  }

  const grandTotal = calculateGrandTotal()

  const formatDisplayValue = (value: number | string | null | undefined) => {
    return formatGoldValue(value)
  }

  useEffect(() => {
    if (formData.invoiceEnabled && !formData.invoiceNumber) {
      handleFieldChange('invoiceNumber', generateInvoiceNumber())
    }
  }, [formData.invoiceEnabled, formData.invoiceNumber])

  useEffect(() => {
    if (!formData.invoiceEnabled) {
      setValue('invoiceNumber', '')
    }
  }, [formData.invoiceEnabled, setValue])

  const handleFormSubmit = (values: EntryFormValues) => {
    if (isSubmitting) return
    setIsSubmitting(true)
    onSave(values)
    window.setTimeout(() => setIsSubmitting(false), 0)
  }

  return (
    <form onSubmit={handleSubmit(handleFormSubmit)} className="space-y-3" aria-busy={isSubmitting}>
      <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3">
        <div className="grid gap-3 md:grid-cols-2">
          <label className="grid gap-2 text-sm text-slate-700">
            <span>{t('entryForm.customer')}</span>
            {customers.length === 0 ? (
              <div className="space-y-3 rounded-2xl border border-dashed border-slate-300 bg-white p-4">
                <p className="text-sm text-slate-600">{t('entryForm.createCustomerBefore')}</p>
                <Button type="button" variant="outline" onClick={() => navigate('/customers')}>
                  {t('entryForm.createCustomer')}
                </Button>
              </div>
            ) : (
              <>
                <input
                  type="text"
                  value={customerQuery}
                  onChange={(event) => setCustomerQuery(event.target.value)}
                  placeholder={t('entryForm.searchCustomer')}
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-gold focus:ring-2 focus:ring-gold/20"
                />
                <select
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-gold focus:ring-2 focus:ring-gold/20"
                  value={formData.customerId}
                  onChange={(event) => handleFieldChange('customerId', event.target.value)}
                >
                  <option value="">{t('entryForm.selectCustomer')}</option>
                  {customerOptions.map((customer) => (
                    <option key={customer.id} value={customer.id}>
                      {customer.fullName}
                    </option>
                  ))}
                </select>
              </>
            )}
            {errors.customerId ? <p className="text-xs text-rose-600">{errors.customerId.message}</p> : null}
          </label>
          <Input label={t('entryForm.date')} type="date" value={formData.date} onChange={(event) => handleFieldChange('date', event.target.value)} error={errors.date?.message} />
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3">
        <div className="grid gap-3 md:grid-cols-2">
          <div className="grid gap-2 text-sm text-slate-700">
            <span>{t('entryForm.direction')}</span>
            <div className="flex gap-2">
              {(['receive', 'give'] as const).map((value) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => handleFieldChange('direction', value)}
                  className={`flex-1 rounded-2xl border px-4 py-3 text-sm font-semibold transition ${formData.direction === value ? 'border-emerald-500/40 bg-[#0f172a] text-white shadow-[0_0_0_1px_rgba(16,185,129,0.35),0_0_16px_rgba(16,185,129,0.16)] dark:border-emerald-400/50 dark:bg-[#0f172a] dark:text-white' : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'}`}
                >
                  {value === 'receive' ? t('entryForm.goldReceived') : t('entryForm.goldGiven')}
                </button>
              ))}
            </div>
          </div>
          <div className="grid gap-2 text-sm text-slate-700">
            <span>{t('entryForm.entryMode')}</span>
            <div className="flex flex-wrap gap-2">
              {([
                { value: 'gold', label: t('entryForm.goldOnly') },
                { value: 'labour', label: t('entryForm.labourOnly') },
                { value: 'both', label: t('entryForm.goldPlusLabour') },
              ] as const).map((option) => (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => handleFieldChange('entryMode', option.value)}
                  className={`rounded-2xl border px-4 py-3 text-sm font-semibold transition ${formData.entryMode === option.value ? 'border-emerald-500/40 bg-[#0f172a] text-white shadow-[0_0_0_1px_rgba(16,185,129,0.35),0_0_16px_rgba(16,185,129,0.16)] dark:border-emerald-400/50 dark:bg-[#0f172a] dark:text-white' : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'}`}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3">
        <div className="grid gap-2 text-sm text-slate-700">
          <span>{t('entryForm.conversionFormula')}</span>
          <div className="flex flex-wrap gap-2">
            {Object.entries(formulaMethods).map(([key, value]) => (
              <button
                key={key}
                type="button"
                onClick={() => handleFieldChange('formulaMethod', key)}
                className={`rounded-2xl border px-4 py-3 text-sm font-semibold transition ${formData.formulaMethod === key ? 'border-emerald-500/40 bg-[#0f172a] text-white shadow-[0_0_0_1px_rgba(16,185,129,0.35),0_0_16px_rgba(16,185,129,0.16)] dark:border-emerald-400/50 dark:bg-[#0f172a] dark:text-white' : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'}`}
              >
                {value.label.replace('Method 1: ', '').replace('Method 2: ', '').replace('Method 3: ', '')}
              </button>
            ))}
          </div>
        </div>
      </div>

      {(entryMode === 'gold' || entryMode === 'both') && (
        <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3">
          <div className="grid gap-3 md:grid-cols-2">
            <Input label={t('entryForm.twentyFourKWeight')} type="text" inputMode="decimal" pattern="[0-9]*[.,]?[0-9]*" value={weight24k ?? ''} onChange={(e) => handleFieldChange('weight24k', e.target.value)} />
            <Input label={t('entryForm.twentyOneKWeight')} type="text" inputMode="decimal" pattern="[0-9]*[.,]?[0-9]*" value={weight21k ?? ''} onChange={(e) => handleFieldChange('weight21k', e.target.value)} />
          </div>
        </div>
      )}

      {(entryMode === 'labour' || entryMode === 'both') && (
        <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3">
          <div className="grid gap-3 md:grid-cols-3">
            <Input label={t('entryForm.twentyOneKLabourWeight')} type="text" inputMode="decimal" pattern="[0-9]*[.,]?[0-9]*" value={labourWeight ?? ''} onChange={(e) => handleFieldChange('labourWeight21k', e.target.value)} />
            <Input label={t('entryForm.labourRate')} type="text" inputMode="decimal" pattern="[0-9]*[.,]?[0-9]*" value={labourRate ?? ''} onChange={(e) => handleFieldChange('labourRate', e.target.value)} />
            <div className="grid gap-2 text-sm text-slate-700">
              <span>{t('entryForm.labourAmount')}</span>
              <div className="rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-900">
                {formatDisplayValue(formData.labourAmount)} SAR
              </div>
            </div>
          </div>
          <label className="mt-3 flex items-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-700">
            <input type="checkbox" checked={Boolean(formData.labourPaymentReceived)} onChange={(event) => handleFieldChange('labourPaymentReceived', event.target.checked)} className="h-4 w-4 rounded" />
            <span>{t('entryForm.labourPaymentReceived')}</span>
          </label>
        </div>
      )}

      <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3">
        <div className="grid gap-3 md:grid-cols-2">
          <label className="flex items-center gap-3">
            <input type="checkbox" checked={Boolean(formData.vatEnabled)} onChange={(event) => handleToggleFieldChange('vatEnabled', event.target.checked)} className="h-4 w-4 rounded" />
            <span className="text-sm text-slate-700">{t('entryForm.enableVat')} ({settings?.vatPercentage ?? 15}%)</span>
          </label>
          <label className="flex items-center gap-3">
            <input type="checkbox" checked={Boolean(formData.invoiceEnabled)} onChange={(event) => handleToggleFieldChange('invoiceEnabled', event.target.checked)} className="h-4 w-4 rounded" />
            <span className="text-sm text-slate-700">{t('entryForm.enableInvoice')}</span>
          </label>
        </div>
        {invoiceEnabled && (
          <Input
            label={t('entryForm.invoiceNumber')}
            value={formData.invoiceNumber ?? ''}
            onChange={(event) => handleFieldChange('invoiceNumber', event.target.value)}
            error={errors.invoiceNumber?.message}
          />
        )}
      </div>

      <div className="rounded-2xl border border-gold/20 bg-gold/5 p-3">
        <div className="grid gap-2 text-sm">
          <div className="flex items-center justify-between">
            <span className="text-slate-700">{t('entryForm.gold')}:</span>
            <span className="font-medium text-slate-900">24K {formatDisplayValue(formData.weight24k)}g / 21K {formatDisplayValue(formData.weight21k)}g</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-slate-700">{t('entryForm.labour')}:</span>
            <span className="font-medium text-slate-900">{formatDisplayValue(formData.labourAmount)} SAR</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-slate-700">{t('entryForm.vat')}:</span>
            <span className="font-medium text-slate-900">{formatDisplayValue(formData.vatAmount)} SAR</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-slate-700">{t('entryForm.invoice')}:</span>
            <span className="font-medium text-slate-900">{formData.invoiceNumber || '—'}</span>
          </div>
          <div className="border-t border-gold/20 pt-2 text-base font-semibold">
            <div className="flex items-center justify-between">
              <span>{t('entryForm.grandTotal')}:</span>
              <span className="text-gold">{formatDisplayValue(grandTotal)} SAR</span>
            </div>
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3">
        <div className="space-y-3">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="w-full rounded-3xl border-2 border-dashed border-slate-300 bg-white px-4 py-8 text-center text-sm text-slate-600 transition hover:border-gold hover:bg-gold/5"
          >
            {t('entryForm.uploadPhotoHint')}
          </button>
          <input ref={fileInputRef} type="file" multiple accept="image/*" onChange={handlePhotoUpload} className="hidden" />

          {formData.photos && formData.photos.length > 0 && (
            <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3">
              {formData.photos.map((photo, index) => (
                <div key={index} className="relative">
                  <img src={photo} alt={`preview-${index}`} className="h-32 w-full rounded-2xl object-cover" />
                  <button
                    type="button"
                    onClick={() => {
                      setActivePhotoIndex(index)
                      setViewerOpen(true)
                    }}
                    className="absolute left-2 top-2 rounded-full bg-slate-900/70 p-1 text-white"
                  >
                    <ZoomIn className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => removePhoto(index)}
                    className="absolute right-2 top-2 rounded-full bg-rose-600 p-1 text-white hover:bg-rose-700"
                  >
                    <X className="h-4 w-4" />
                  </button>
                  {photoMeta[index] ? (
                    <p className="mt-2 text-xs text-slate-500">
                      {formatBytes(photoMeta[index].originalSizeBytes)} → {formatBytes(photoMeta[index].compressedSizeBytes)}
                    </p>
                  ) : null}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3">
        <Textarea label={t('entryForm.notes')} value={formData.notes ?? ''} onChange={(event) => handleFieldChange('notes', event.target.value)} />
      </div>

      <Modal open={viewerOpen} title={t('entryForm.uploadPhotoHint')} description="Compressed preview" onClose={() => setViewerOpen(false)}>
        {activePhotoIndex !== null && formData.photos && formData.photos[activePhotoIndex] ? (
          <ZoomableImage src={formData.photos[activePhotoIndex]} alt="Entry photo preview" />
        ) : null}
      </Modal>

      <div className="flex flex-col gap-3 sm:flex-row sm:justify-end">
        <Button variant="ghost" type="button" onClick={onCancel}>
          {t('entryForm.cancel')}
        </Button>
        <Button type="submit" disabled={isSubmitting}>{isSubmitting ? 'Saving…' : entry ? t('entryForm.updateEntry') : t('entryForm.addEntry')}</Button>
      </div>
    </form>
  )
}

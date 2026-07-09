import { formulaMethods, type FormulaMethod } from '../types/entry'

export function parseGoldValue(value: string | number | null | undefined): number {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : 0
  }

  const parsed = Number.parseFloat(String(value ?? ''))
  return Number.isFinite(parsed) ? parsed : 0
}

export function roundGoldValue(value: number): number {
  return Number(Number(value).toFixed(3))
}

export function formatGoldValue(value: string | number | null | undefined): string {
  return parseGoldValue(value).toFixed(3)
}

export function convertWeight(value: string | number | null | undefined, formulaMethod: FormulaMethod, direction: 'to21k' | 'to24k'): number {
  const parsedValue = parseGoldValue(value)
  const formula = formulaMethods[formulaMethod]
  const result = direction === 'to21k' ? parsedValue * formula.factor : parsedValue * formula.reverseFactor
  return roundGoldValue(result)
}

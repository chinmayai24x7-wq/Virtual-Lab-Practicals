import type { Rng } from '../core/rng'

export type ItemDef = { id: string; label: string; hint?: string }
export type Column = { key: string; label: string; unit: string; decimals: number; measured: boolean }
export type Truth = Record<string, number>
export type Setting = { label: string; unit: string; values: number[]; valueLabels?: string[]; min?: number; max?: number; step?: number }
export type GraphSpec = { x: string; y: string; title: string; xLabel: string; yLabel: string; kind: 'line' | 'curve' | 'min' }

export interface PhysExperiment {
  id: string
  title: string
  aim: string
  principle: string
  principleKeywords: string[][]           // each inner list = synonyms; need >= half the groups for full marks
  formulas: { expr: string; terms: string }[]
  formulaTokens: string[]                 // normalised fragments the student's formula must contain (any one set of >=2)
  diagramParts: string[]
  leftItems: ItemDef[]                    // consumables / loose items
  rightItems: ItemDef[]                   // instruments
  required: string[]                      // item ids needed for correct set-up
  setting: Setting                        // the knob the student turns
  columns: Column[]
  minRows: number
  simulate(seed: number): Truth
  /** Instrument display at a setting. noise=null gives the ideal value. */
  measure(truth: Truth, setting: number, rng: Rng | null): Record<string, number>
  /** Value a correct student gets from their own (parsed) rows. null if not computable. */
  reference(rows: Record<string, number>[], truth: Truth): number | null
  answer(truth: Truth): number
  answerLabel: string
  answerUnit: string
  calcTolerance?: number
  answerTolerance: number                 // relative
  readingTolerance: number                // relative
  graph?: GraphSpec
  given?: (truth: Truth) => { label: string; value: string }[]
  /** Optional: collapse a row (e.g. main scale + vernier) into one number for reading comparison. */
  readingValue?: (row: Record<string, number>) => number
  readingAbs?: number
}

export type PhysRecord = {
  principle: string
  formula: string
  diagramLabels: string[]
  tableHeaders: string[]
  rows: Record<string, string>[]
  calculation: string
  resultValue: string
  resultUnit: string
}

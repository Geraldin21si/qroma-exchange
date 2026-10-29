import type { InventoryAsset } from './inventory'

export type ImportIssueSeverity =
  | 'WARNING'
  | 'ERROR'

export interface ImportIssue {
  rowNumber: number
  sheetName: string
  field?: string
  severity: ImportIssueSeverity
  message: string
}

export interface ParsedInventoryRow {
  sourceRowNumber: number
  sourceSheet: string
  asset: InventoryAsset
  issues: ImportIssue[]
  canImport: boolean
}

export interface InventoryImportResult {
  fileName: string
  processedAt: string
  totalRows: number
  validRows: number
  observedRows: number
  rejectedRows: number
  emptyImeiCount: number
  duplicateImeiCount: number
  rows: ParsedInventoryRow[]
  issues: ImportIssue[]
}

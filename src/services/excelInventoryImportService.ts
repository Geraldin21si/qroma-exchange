import type {
  InventoryAsset,
  AssetSituation,
  AuctionEligibility,
  OperationalStatus,
  PhysicalCondition,
  ValuationStatus,
} from '../types/inventory'
import type {
  ImportIssue,
  InventoryImportResult,
  ParsedInventoryRow,
} from '../types/inventoryImport'

type ExcelCellValue =
  | string
  | number
  | boolean
  | Date
  | null
  | undefined

type ExcelRow = Record<string, ExcelCellValue>

const SOURCE_SHEETS = ['ExComm', 'Gerentes']

function normalizeText(value: ExcelCellValue) {
  return String(value ?? '')
    .trim()
    .replace(/\s+/g, ' ')
}

function normalizeUpper(value: ExcelCellValue) {
  return normalizeText(value).toUpperCase()
}

function readText(
  row: ExcelRow,
  possibleHeaders: string[],
) {
  const rowEntries = Object.entries(row)

  const matchedEntry = rowEntries.find(([header]) => {
    const normalizedHeader = normalizeUpper(header)

    return possibleHeaders.some(
      (possibleHeader) =>
        normalizedHeader ===
        normalizeUpper(possibleHeader),
    )
  })

  return matchedEntry
    ? normalizeText(matchedEntry[1])
    : ''
}

function readNumber(
  row: ExcelRow,
  possibleHeaders: string[],
) {
  const rawValue = readText(row, possibleHeaders)

  if (!rawValue) {
    return undefined
  }

  const normalizedValue = rawValue
    .replace(/S\/\s*/gi, '')
    .replace(/\s/g, '')
    .replace(/,/g, '')

  const numericValue = Number(normalizedValue)

  return Number.isFinite(numericValue)
    ? numericValue
    : undefined
}

function normalizeOperationalStatus(
  value: string,
): OperationalStatus {
  const normalizedValue = normalizeUpper(value)

  if (normalizedValue.includes('INOPERATIVO')) {
    return 'INOPERATIVE'
  }

  if (normalizedValue.includes('OPERATIVO')) {
    return 'OPERATIONAL'
  }

  return 'PENDING_REVIEW'
}

function normalizePhysicalCondition(
  value: string,
): PhysicalCondition {
  const normalizedValue = normalizeUpper(value)

  if (normalizedValue.includes('BUENO')) {
    return 'GOOD'
  }

  if (normalizedValue.includes('MEDIO')) {
    return 'MEDIUM'
  }

  if (
    normalizedValue.includes('MALO') ||
    normalizedValue.includes('OBSERVADO')
  ) {
    return 'OBSERVED'
  }

  return 'NOT_REPORTED'
}

function normalizeAssetSituation(
  custody: string,
  purchaseStatus: string,
): AssetSituation {
  const combinedValue = normalizeUpper(
    `${custody} ${purchaseStatus}`,
  )

  if (combinedValue.includes('EXTRAVIADO')) {
    return 'LOST'
  }

  if (combinedValue.includes('NO LOCALIZADO')) {
    return 'NOT_LOCATED'
  }

  if (
    combinedValue.includes('BAJA') ||
    combinedValue.includes('AMBIENTAL')
  ) {
    return 'ENVIRONMENTAL_DISPOSAL'
  }

  if (combinedValue.includes('VENDIDO')) {
    return 'SOLD'
  }

  if (combinedValue.includes('ASIGNADO')) {
    return 'ASSIGNED'
  }

  return 'AVAILABLE'
}

function createAssetId(
  sheetName: string,
  rowNumber: number,
) {
  const sourcePrefix =
    sheetName === 'ExComm' ? 'EXC' : 'GER'

  return `IMP-${sourcePrefix}-${String(
    rowNumber,
  ).padStart(4, '0')}`
}

function calculateValuationStatus(
  marketValuation?: number,
  qromaProposedValue?: number,
): ValuationStatus {
  if (
    marketValuation !== undefined &&
    qromaProposedValue !== undefined
  ) {
    return 'VALUED'
  }

  if (
    marketValuation === undefined &&
    qromaProposedValue === undefined
  ) {
    return 'NOT_VALUED'
  }

  return 'INCOMPLETE'
}

function evaluateEligibility(
  operationalStatus: OperationalStatus,
  assetSituation: AssetSituation,
  qromaProposedValue?: number,
): {
  eligibility: AuctionEligibility
  reason?: string
} {
  if (operationalStatus !== 'OPERATIONAL') {
    return {
      eligibility: 'NOT_ELIGIBLE',
      reason: 'El equipo no está operativo',
    }
  }

  if (assetSituation === 'LOST') {
    return {
      eligibility: 'NOT_ELIGIBLE',
      reason: 'El activo está registrado como extraviado',
    }
  }

  if (assetSituation === 'NOT_LOCATED') {
    return {
      eligibility: 'NOT_ELIGIBLE',
      reason: 'El activo no ha sido localizado',
    }
  }

  if (assetSituation === 'ASSIGNED') {
    return {
      eligibility: 'NOT_ELIGIBLE',
      reason: 'El activo se encuentra asignado',
    }
  }

  if (assetSituation === 'SOLD') {
    return {
      eligibility: 'NOT_ELIGIBLE',
      reason: 'El activo ya fue vendido',
    }
  }

  if (
    assetSituation === 'ENVIRONMENTAL_DISPOSAL'
  ) {
    return {
      eligibility: 'NOT_ELIGIBLE',
      reason:
        'El activo está registrado para baja ambiental',
    }
  }

  if (
    qromaProposedValue === undefined ||
    qromaProposedValue <= 0
  ) {
    return {
      eligibility: 'NOT_ELIGIBLE',
      reason:
        'El activo no cuenta con valor propuesto por Qroma',
    }
  }

  return {
    eligibility: 'ELIGIBLE',
  }
}

function buildParsedRow(
  row: ExcelRow,
  sheetName: string,
  sourceRowNumber: number,
): ParsedInventoryRow {
  const issues: ImportIssue[] = []

  const equipmentName = readText(row, [
    'EQUIPO ANTIGUO',
    'EQUIPO',
    'MODELO',
  ])

  const imei = readText(row, ['IMEI'])

  const custody = readText(row, [
    'CUSTODIA',
    'UBICACION',
    'UBICACIÓN',
  ])

const operationalText = readText(row, [
  'ESTADO DE EQUIPO',
  'ESTADO DEL EQUIPO',
  'ESTADO EQUIPO',
])


  const batteryHealth = readNumber(row, [
    'ESTADO DE BATERIA',
    'ESTADO DE BATERÍA',
    'BATERIA',
    'BATERÍA',
  ])

  const physicalConditionText = readText(row, [
    'ESTADO FISICO',
    'ESTADO FÍSICO',
  ])

  const marketValuation = readNumber(row, [
    'VALORIZACION MERCADO / TASACION',
    'VALORIZACIÓN MERCADO / TASACIÓN',
    'VALORIZACION MERCADO',
    'VALORIZACIÓN MERCADO',
    'VALORIZACION DE MERCADO / TASACION',
    'VALORIZACIÓN DE MERCADO / TASACIÓN',
    'VALORIZACION DE MERCADO',
    'VALORIZACIÓN DE MERCADO',
  ])



  const tradeInValuation = readNumber(row, [
    'VALORIZACION TRADE IN APPLE',
    'VALORIZACIÓN TRADE IN APPLE',
    'TRADE IN APPLE',
  ])

  const qromaProposedValue = readNumber(row, [
    'VALOR PROPUESTO QROMA',
    'VALORIZACION PROPUESTA QROMA',
    'VALORIZACIÓN PROPUESTA QROMA',
  ])

  const purchaseStatus = readText(row, [
    'ESTADO DE COMPRA',
    'ESTADO COMPRA',
  ])

  if (!equipmentName) {
    issues.push({
      rowNumber: sourceRowNumber,
      sheetName,
      field: 'equipmentName',
      severity: 'ERROR',
      message:
        'La fila no contiene una descripción del equipo.',
    })
  }

  if (!imei) {
    issues.push({
      rowNumber: sourceRowNumber,
      sheetName,
      field: 'imei',
      severity: 'WARNING',
      message: 'El IMEI no fue informado.',
    })
  }

  if (marketValuation === undefined) {
    issues.push({
      rowNumber: sourceRowNumber,
      sheetName,
      field: 'marketValuation',
      severity: 'WARNING',
      message:
        'La valorización de mercado no fue informada.',
    })
  }

  if (qromaProposedValue === undefined) {
    issues.push({
      rowNumber: sourceRowNumber,
      sheetName,
      field: 'qromaProposedValue',
      severity: 'WARNING',
      message:
        'El valor propuesto por Qroma no fue informado.',
    })
  }

  const operationalStatus =
    normalizeOperationalStatus(operationalText)

  const physicalCondition =
    normalizePhysicalCondition(
      physicalConditionText,
    )

  const assetSituation = normalizeAssetSituation(
    custody,
    purchaseStatus,
  )

  const valuationStatus =
    calculateValuationStatus(
      marketValuation,
      qromaProposedValue,
    )

  const eligibilityResult = evaluateEligibility(
    operationalStatus,
    assetSituation,
    qromaProposedValue,
  )

  const generatedAssetId = createAssetId(
    sheetName,
    sourceRowNumber,
  )

  const asset: InventoryAsset = {
    id: generatedAssetId,
    sourceGroup:
      sheetName === 'ExComm'
        ? 'EXCOMM'
        : 'MANAGERS',
    equipmentName:
      equipmentName || 'Equipo sin descripción',
    category: 'Celular',
    brand: 'Pendiente de clasificar',
    model: equipmentName || 'No informado',
    imei: imei || undefined,
    previousUserAlias: `Usuario origen ${generatedAssetId}`,
    custodyLocation: custody || 'No informada',
    operationalStatus,
    batteryHealth,
    physicalCondition,
    marketValuation,
    tradeInValuation,
    qromaProposedValue,
    accountingSupport:
      marketValuation !== undefined
        ? 'Valorización importada desde Excel'
        : undefined,
    assetSituation,
    valuationStatus,
    auctionEligibility:
      eligibilityResult.eligibility,
    eligibilityReason:
      eligibilityResult.reason,
    hasPhotos: false,
    synchronizationStatus: 'IMPORTED',
    importedAt: new Date().toISOString(),
    observations: purchaseStatus || undefined,
  }

  const hasBlockingError = issues.some(
    (issue) => issue.severity === 'ERROR',
  )

  return {
    sourceRowNumber,
    sourceSheet: sheetName,
    asset,
    issues,
    canImport: !hasBlockingError,
  }
}

function detectDuplicateImeis(
  rows: ParsedInventoryRow[],
) {
  const imeiOccurrences = new Map<
    string,
    ParsedInventoryRow[]
  >()

  rows.forEach((row) => {
    const imei = row.asset.imei?.trim()

    if (!imei) {
      return
    }

    const existingRows =
      imeiOccurrences.get(imei) ?? []

    existingRows.push(row)
    imeiOccurrences.set(imei, existingRows)
  })

  let duplicateImeiCount = 0

  imeiOccurrences.forEach((duplicateRows, imei) => {
    if (duplicateRows.length <= 1) {
      return
    }

    duplicateImeiCount += duplicateRows.length

    duplicateRows.forEach((row) => {
      const duplicateIssue: ImportIssue = {
        rowNumber: row.sourceRowNumber,
        sheetName: row.sourceSheet,
        field: 'imei',
        severity: 'WARNING',
        message: `El IMEI ${imei} está repetido en el archivo.`,
      }

      row.issues.push(duplicateIssue)

      row.asset.auctionEligibility =
        'NOT_ELIGIBLE'

      row.asset.eligibilityReason =
        'El IMEI está repetido y requiere validación'
    })
  })

  return duplicateImeiCount
}

export async function parseInventoryWorkbook(
  file: File,
): Promise<InventoryImportResult> {
  const XLSX = await import('xlsx')

  const fileBuffer = await file.arrayBuffer()

  const workbook = XLSX.read(fileBuffer, {
    type: 'array',
    cellDates: true,
  })

  const parsedRows: ParsedInventoryRow[] = []
  const globalIssues: ImportIssue[] = []

  SOURCE_SHEETS.forEach((sheetName) => {
    const worksheet = workbook.Sheets[sheetName]

    if (!worksheet) {
      globalIssues.push({
        rowNumber: 0,
        sheetName,
        severity: 'ERROR',
        message: `No se encontró la hoja obligatoria ${sheetName}.`,
      })

      return
    }

    const sheetRows = XLSX.utils.sheet_to_json<
      ExcelRow
    >(worksheet, {
      defval: '',
      raw: false,
    })

    sheetRows.forEach((row, rowIndex) => {
      const sourceRowNumber = rowIndex + 2

      const hasValues = Object.values(row).some(
        (value) => normalizeText(value) !== '',
      )

      if (!hasValues) {
        return
      }

      parsedRows.push(
        buildParsedRow(
          row,
          sheetName,
          sourceRowNumber,
        ),
      )
    })
  })

  const duplicateImeiCount =
    detectDuplicateImeis(parsedRows)

  const allIssues = [
    ...globalIssues,
    ...parsedRows.flatMap((row) => row.issues),
  ]

  const validRows = parsedRows.filter(
    (row) =>
      row.canImport &&
      row.issues.length === 0,
  ).length

  const observedRows = parsedRows.filter(
    (row) =>
      row.canImport &&
      row.issues.length > 0,
  ).length

  const rejectedRows = parsedRows.filter(
    (row) => !row.canImport,
  ).length

  const emptyImeiCount = parsedRows.filter(
    (row) => !row.asset.imei,
  ).length

  return {
    fileName: file.name,
    processedAt: new Date().toISOString(),
    totalRows: parsedRows.length,
    validRows,
    observedRows,
    rejectedRows,
    emptyImeiCount,
    duplicateImeiCount,
    rows: parsedRows,
    issues: allIssues,
  }
}

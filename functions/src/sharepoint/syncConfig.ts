import type { ColumnDefinition } from './sharePointClient'

/*
 * Colecciones de Firestore que se replican en SharePoint. Cada una
 * tiene su propia lista. emailOutbox y notifications se excluyen
 * porque son mensajes temporales, no registros del negocio.
 */
export const SYNCED_COLLECTIONS = {
  inventoryAssets: 'QX Inventario TI',
  inventoryImports: 'QX Importaciones de inventario',
  auctions: 'QX Subastas',
  bids: 'QX Ofertas',
  purchases: 'QX Compras',
  payments: 'QX Pagos',
  invoices: 'QX Facturas y boletas',
  deliveries: 'QX Entregas',
  generatedDocuments: 'QX Documentos generados',
  auditLogs: 'QX Auditoria',
} as const

export type SyncedCollection = keyof typeof SYNCED_COLLECTIONS

export function isSyncedCollection(value: string): value is SyncedCollection {
  return Object.prototype.hasOwnProperty.call(SYNCED_COLLECTIONS, value)
}

/*
 * Mismo esquema para todas las listas: columnas clave para filtrar y
 * buscar en SharePoint, más una copia completa del registro en JSON.
 */
export const LIST_COLUMNS: ColumnDefinition[] = [
  { name: 'IdRegistro', displayName: 'Id registro', type: 'text', indexed: true },
  { name: 'Estado', displayName: 'Estado', type: 'text', indexed: true },
  { name: 'TipoDocumento', displayName: 'Tipo de documento', type: 'text' },
  { name: 'NumeroDocumento', displayName: 'Número de documento', type: 'text' },
  { name: 'Colaborador', displayName: 'Colaborador', type: 'text' },
  { name: 'Correo', displayName: 'Correo', type: 'text', indexed: true },
  { name: 'Activo', displayName: 'Activo', type: 'text' },
  { name: 'CodigoActivo', displayName: 'Código de activo', type: 'text', indexed: true },
  { name: 'Monto', displayName: 'Monto', type: 'number' },
  { name: 'Moneda', displayName: 'Moneda', type: 'text' },
  { name: 'IdCompra', displayName: 'Id compra', type: 'text', indexed: true },
  { name: 'IdSubasta', displayName: 'Id subasta', type: 'text' },
  { name: 'FechaRegistro', displayName: 'Fecha de registro', type: 'dateTime' },
  { name: 'FechaActualizacion', displayName: 'Fecha de actualización', type: 'dateTime' },
  { name: 'ArchivosSharePoint', displayName: 'Archivos en SharePoint', type: 'note' },
  { name: 'DatosCompletos', displayName: 'Datos completos (JSON)', type: 'note' },
]

export const DOCUMENT_TYPE_LABELS: Record<string, string> = {
  INVOICE: 'Factura',
  RECEIPT: 'Boleta',
  OFFICIAL_INVOICE: 'Factura',
  OFFICIAL_RECEIPT: 'Boleta',
  QROMA_PURCHASE_RECEIPT: 'Comprobante de compra',
  DELIVERY_ACT: 'Acta de entrega',
}

/*
 * Carpeta de la biblioteca donde se guarda cada archivo, según la
 * colección y el campo que contiene la ruta de Firebase Storage.
 */
export function getFolderForFile(
  collection: SyncedCollection,
  fieldName: string,
  record: Record<string, unknown>,
  year: string,
): string[] {
  const documentType = typeof record.documentType === 'string'
    ? record.documentType
    : ''

  switch (collection) {
    case 'invoices':
      return [documentType === 'RECEIPT' ? 'Boletas' : 'Facturas', year]

    case 'generatedDocuments':
      if (documentType === 'DELIVERY_ACT') return ['Actas de entrega', year]
      if (documentType === 'OFFICIAL_RECEIPT') return ['Boletas', year]
      if (documentType === 'OFFICIAL_INVOICE') return ['Facturas', year]
      return ['Comprobantes de compra', year]

    case 'payments':
      return ['Constancias de pago', year]

    case 'deliveries':
      return ['Firmas de entrega', year]

    case 'auctions':
      return ['Imagenes de subastas', year]

    case 'inventoryImports':
      return ['Inventario', 'Archivos importados', year]

    default:
      return ['Otros archivos', collection, fieldName]
  }
}

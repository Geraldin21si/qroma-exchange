export type OperationalStatus =
  | 'OPERATIONAL'
  | 'INOPERATIVE'
  | 'PENDING_REVIEW'

export type PhysicalCondition =
  | 'GOOD'
  | 'MEDIUM'
  | 'OBSERVED'
  | 'NOT_REPORTED'

export type AssetSituation =
  | 'AVAILABLE'
  | 'ASSIGNED'
  | 'NOT_LOCATED'
  | 'LOST'
  | 'SOLD'
  | 'ENVIRONMENTAL_DISPOSAL'
  | 'IN_AUCTION'
  | 'RESERVED'
  | 'DELIVERED'

export type ValuationStatus =
  | 'VALUED'
  | 'NOT_VALUED'
  | 'INCOMPLETE'

export type AuctionEligibility =
  | 'ELIGIBLE'
  | 'NOT_ELIGIBLE'

export type SynchronizationStatus =
  | 'IMPORTED'
  | 'PENDING_SHAREPOINT'
  | 'SYNCHRONIZED'
  | 'ERROR'

export interface InventoryAsset {
  id: string
  sourceGroup: 'EXCOMM' | 'MANAGERS' | 'MANUAL'
  equipmentName: string
  category: string
  brand: string
  model: string
  capacity?: string
  imei?: string
  assetCode?: string
  previousUserAlias?: string
  custodyLocation?: string
  operationalStatus: OperationalStatus
  batteryHealth?: number
  physicalCondition: PhysicalCondition
  marketValuation?: number
  tradeInValuation?: number
  qromaProposedValue?: number
  accountingSupport?: string
  assetSituation: AssetSituation
  valuationStatus: ValuationStatus
  auctionEligibility: AuctionEligibility
  eligibilityReason?: string
  hasPhotos: boolean
  synchronizationStatus: SynchronizationStatus
  importedAt: string
  observations?: string
}

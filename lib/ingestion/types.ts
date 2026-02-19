export type ParseConfig = {
  priceRegex?: string
  shippingRegex?: string
  inStockRegex?: string
  outOfStockRegex?: string
  fixedShipping?: number
}

export type MonitoredTarget = {
  id: string
  variantId: string
  retailerId: string
  productUrl: string
  parseConfig: ParseConfig | null
}

export type ParsedOffer = {
  priceItem: number
  priceShipping: number
  priceFinal: number
  isInStock: boolean
  raw: {
    extractedPriceText?: string
    extractedShippingText?: string
  }
}

export type RunItemResult = {
  monitoredUrlId: string
  variantId: string
  retailerId: string
  productUrl: string
  status: 'success' | 'failed'
  message: string
  parsedOffer?: ParsedOffer
}

import type { ParseConfig, ParsedOffer } from '@/lib/ingestion/types'

function extractByRegex(html: string, expression?: string): string | undefined {
  if (!expression) return undefined

  let regex: RegExp
  try {
    regex = new RegExp(expression, 'i')
  } catch {
    throw new Error(`Invalid regex: ${expression}`)
  }

  const match = html.match(regex)
  if (!match) return undefined
  return (match[1] ?? match[0])?.trim()
}

function toNumberFromPrice(text: string | undefined, fieldName: string): number {
  if (!text) {
    throw new Error(`${fieldName} not found`)
  }

  const digits = text.replace(/[^\d]/g, '')
  if (!digits) {
    throw new Error(`${fieldName} has no numeric value`)
  }

  return Number(digits)
}

export function parseOfferFromHtml(html: string, parseConfig: ParseConfig | null): ParsedOffer {
  if (!parseConfig || !parseConfig.priceRegex) {
    throw new Error('parse_config.priceRegex is required')
  }

  const priceText = extractByRegex(html, parseConfig.priceRegex)
  const shippingText = extractByRegex(html, parseConfig.shippingRegex)
  const inStockHit = extractByRegex(html, parseConfig.inStockRegex)
  const outOfStockHit = extractByRegex(html, parseConfig.outOfStockRegex)

  const priceItem = toNumberFromPrice(priceText, 'price')
  const priceShipping =
    typeof parseConfig.fixedShipping === 'number'
      ? parseConfig.fixedShipping
      : shippingText
        ? toNumberFromPrice(shippingText, 'shipping')
        : 0
  const isInStock = outOfStockHit ? false : inStockHit ? true : true

  return {
    priceItem,
    priceShipping,
    priceFinal: priceItem + priceShipping,
    isInStock,
    raw: {
      extractedPriceText: priceText,
      extractedShippingText: shippingText,
    },
  }
}

export type CoupangSearchItem = {
  productName: string
  productUrl: string
  price: number
  rank: number
}

const COUPANG_BASE_URL = 'https://www.coupang.com'

export function buildCoupangSearchUrl(keyword: string) {
  return `${COUPANG_BASE_URL}/np/search?component=&q=${encodeURIComponent(keyword)}&channel=user`
}

function stripTags(input: string) {
  return input.replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim()
}

function decodeHtmlEntities(input: string) {
  return input
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
}

function extractPrice(text: string) {
  const digits = text.replace(/[^\d]/g, '')
  if (!digits) return null
  return Number(digits)
}

export function parseCoupangSearchHtml(html: string, limit = 20): CoupangSearchItem[] {
  const items: CoupangSearchItem[] = []
  const blocks =
    html.match(/<li[^>]*class="[^"]*(search-product|ProductUnit_productUnit)[^"]*"[^>]*>[\s\S]*?<\/li>/g) ??
    []

  for (const block of blocks) {
    if (items.length >= limit) break

    const urlMatch =
      block.match(/<a[^>]*class="[^"]*search-product-link[^"]*"[^>]*href="([^"]+)"/i) ??
      block.match(/<a[^>]*href="([^"]+)"[^>]*>/i)
    const nameMatch =
      block.match(/class="name"[^>]*>([\s\S]*?)<\/(?:div|span|a)>/i) ??
      block.match(/class="ProductUnit_productNameV2[^"]*"[^>]*>([\s\S]*?)<\/(?:div|span|a)>/i) ??
      block.match(/class="name"[^>]*>([\s\S]*?)<\/[^>]+>/i)
    const priceMatch =
      block.match(/class="price-value"[^>]*>([\s\S]*?)<\/(?:strong|span|div)>/i) ??
      block.match(/PriceArea_priceArea[\s\S]*?([0-9]{1,3}(?:,[0-9]{3})+)/i)

    if (!urlMatch || !nameMatch || !priceMatch) continue

    const rawUrl = urlMatch[1] ?? ''
    const productUrl = rawUrl.startsWith('http') ? rawUrl : `${COUPANG_BASE_URL}${rawUrl}`
    const productName = decodeHtmlEntities(stripTags(nameMatch[1] ?? ''))
    const price = extractPrice(stripTags(priceMatch[1] ?? ''))

    if (!productName || !productUrl || price === null) continue

    items.push({
      productName,
      productUrl,
      price,
      rank: items.length + 1,
    })
  }

  return items
}

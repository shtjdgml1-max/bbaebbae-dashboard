import { createSupabaseAdminClient } from '@/lib/supabaseClient'
import { fetchHtmlWithRetry } from '@/lib/ingestion/fetcher'
import {
  buildCoupangSearchUrl,
  parseCoupangSearchHtml,
  type CoupangSearchItem,
} from '@/lib/ingestion/coupangSearch'

type KeywordRow = {
  id: string
  keyword: string
  enabled: boolean
  max_results: number | null
}

type KeywordRunSummary = {
  keywordId: string
  keyword: string
  total: number
  saved: number
}

async function loadKeywords() {
  const supabase = createSupabaseAdminClient()
  const { data, error } = await supabase
    .from('search_keywords')
    .select('id, keyword, enabled, max_results')
    .eq('enabled', true)

  if (error) {
    throw new Error(`Failed to load search_keywords: ${error.message}`)
  }

  return (data ?? []) as KeywordRow[]
}

async function saveResults(keyword: KeywordRow, items: CoupangSearchItem[], checkedAt: string) {
  const supabase = createSupabaseAdminClient()

  for (const item of items) {
    const resultId = crypto.randomUUID()
    const upsert = await supabase.from('search_results').upsert(
      {
        id: resultId,
        keyword_id: keyword.id,
        product_name: item.productName,
        product_url: item.productUrl,
        price: item.price,
        rank: item.rank,
        retailer: 'coupang',
        checked_at: checkedAt,
      },
      { onConflict: 'keyword_id,product_url' },
    )

    if (upsert.error) {
      const update = await supabase
        .from('search_results')
        .update({
          product_name: item.productName,
          price: item.price,
          rank: item.rank,
          retailer: 'coupang',
          checked_at: checkedAt,
        })
        .eq('keyword_id', keyword.id)
        .eq('product_url', item.productUrl)

      if (update.error) {
        throw new Error(`Failed to upsert search_results: ${update.error.message}`)
      }
    }

    const snapshotInsert = await supabase.from('search_result_snapshots').insert({
      id: crypto.randomUUID(),
      keyword_id: keyword.id,
      product_url: item.productUrl,
      price: item.price,
      rank: item.rank,
      retailer: 'coupang',
      checked_at: checkedAt,
    })

    if (snapshotInsert.error) {
      throw new Error(`Failed to save search_result_snapshots: ${snapshotInsert.error.message}`)
    }
  }
}

export async function runKeywordSearch(): Promise<KeywordRunSummary[]> {
  const keywords = await loadKeywords()
  const summaries: KeywordRunSummary[] = []
  const checkedAt = new Date().toISOString()

  for (const keyword of keywords) {
    const url = buildCoupangSearchUrl(keyword.keyword)
    const html = await fetchHtmlWithRetry(url, {
      timeoutMs: 10000,
      retries: 1,
      headers: {
        'accept-language': 'ko-KR,ko;q=0.9,en-US;q=0.7,en;q=0.6',
        referer: 'https://www.coupang.com/',
        'upgrade-insecure-requests': '1',
      },
    })
    const limit = keyword.max_results ?? 20
    const items = parseCoupangSearchHtml(html, limit)

    await saveResults(keyword, items, checkedAt)

    summaries.push({
      keywordId: keyword.id,
      keyword: keyword.keyword,
      total: items.length,
      saved: items.length,
    })
  }

  return summaries
}

export async function testKeywordSearch(keyword: string, limit = 10) {
  const url = buildCoupangSearchUrl(keyword)
  const html = await fetchHtmlWithRetry(url, {
    timeoutMs: 10000,
    retries: 1,
    headers: {
      'accept-language': 'ko-KR,ko;q=0.9,en-US;q=0.7,en;q=0.6',
      referer: 'https://www.coupang.com/',
      'upgrade-insecure-requests': '1',
    },
  })
  return parseCoupangSearchHtml(html, limit)
}

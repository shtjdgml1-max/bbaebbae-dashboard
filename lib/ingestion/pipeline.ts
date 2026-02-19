import { createSupabaseAdminClient } from '@/lib/supabaseClient'
import { fetchHtmlWithRetry } from '@/lib/ingestion/fetcher'
import { parseOfferFromHtml } from '@/lib/ingestion/parser'
import type { MonitoredTarget, RunItemResult } from '@/lib/ingestion/types'

type RunSummary = {
  runId: string | null
  status: 'success' | 'failed'
  total: number
  success: number
  failed: number
  startedAt: string
  finishedAt: string
  items: RunItemResult[]
}

const MAX_CONCURRENCY = 4

function asErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

async function loadTargets() {
  const supabase = createSupabaseAdminClient()
  const { data, error } = await supabase
    .from('monitored_urls')
    .select('id, variant_id, retailer_id, product_url, parse_config')

  if (error) {
    throw new Error(`Failed to load monitored_urls: ${error.message}`)
  }

  return (data ?? []).map((row: any) => {
    return {
      id: String(row.id),
      variantId: String(row.variant_id),
      retailerId: String(row.retailer_id),
      productUrl: String(row.product_url),
      parseConfig: row.parse_config ?? null,
    } satisfies MonitoredTarget
  })
}

async function startRun(triggeredBy: string) {
  const supabase = createSupabaseAdminClient()
  const startedAt = new Date().toISOString()
  const runId = crypto.randomUUID()

  const { error } = await supabase.from('ingestion_runs').insert({
    id: runId,
    status: 'running',
    started_at: startedAt,
    triggered_by: triggeredBy,
  })

  if (error) {
    // eslint-disable-next-line no-console
    console.warn('ingestion_runs insert failed, continue without run id:', error.message)
    return { runId: null as string | null, startedAt }
  }

  return { runId, startedAt }
}

async function finishRun(runId: string | null, status: 'success' | 'failed', finishedAt: string) {
  if (!runId) return

  const supabase = createSupabaseAdminClient()
  const { error } = await supabase
    .from('ingestion_runs')
    .update({ status, finished_at: finishedAt })
    .eq('id', runId)

  if (error) {
    // eslint-disable-next-line no-console
    console.warn('ingestion_runs update failed:', error.message)
  }
}

async function saveOfferAndSnapshot(item: RunItemResult) {
  if (!item.parsedOffer) return

  const supabase = createSupabaseAdminClient()
  const checkedAt = new Date().toISOString()
  const payload = {
    id: crypto.randomUUID(),
    variant_id: item.variantId,
    retailer_id: item.retailerId,
    price_item: item.parsedOffer.priceItem,
    price_shipping: item.parsedOffer.priceShipping,
    price_final: item.parsedOffer.priceFinal,
    is_in_stock: item.parsedOffer.isInStock,
    checked_at: checkedAt,
  }

  const upsert = await supabase.from('offers').upsert(payload, {
    onConflict: 'variant_id,retailer_id',
  })

  if (upsert.error) {
    const update = await supabase
      .from('offers')
      .update({
        price_item: payload.price_item,
        price_shipping: payload.price_shipping,
        price_final: payload.price_final,
        is_in_stock: payload.is_in_stock,
        checked_at: payload.checked_at,
      })
      .eq('variant_id', payload.variant_id)
      .eq('retailer_id', payload.retailer_id)

    if (update.error) {
      throw new Error(`Failed to save offer: ${update.error.message}`)
    }
  }

  const snapshotInsert = await supabase.from('price_snapshots').insert({
    id: crypto.randomUUID(),
    variant_id: item.variantId,
    retailer_id: item.retailerId,
    price_final: item.parsedOffer.priceFinal,
    checked_at: checkedAt,
  })

  if (snapshotInsert.error) {
    throw new Error(`Failed to save snapshot: ${snapshotInsert.error.message}`)
  }
}

async function saveRunItem(runId: string | null, item: RunItemResult) {
  if (!runId) return

  const supabase = createSupabaseAdminClient()
  const { error } = await supabase.from('ingestion_run_items').insert({
    id: crypto.randomUUID(),
    run_id: runId,
    monitored_url_id: item.monitoredUrlId,
    variant_id: item.variantId,
    retailer_id: item.retailerId,
    status: item.status,
    message: item.message,
    raw_payload: item.parsedOffer?.raw ?? null,
    checked_at: new Date().toISOString(),
  })

  if (error) {
    // eslint-disable-next-line no-console
    console.warn('ingestion_run_items insert failed:', error.message)
  }
}

async function processTarget(target: MonitoredTarget): Promise<RunItemResult> {
  try {
    const html = await fetchHtmlWithRetry(target.productUrl, { timeoutMs: 10000, retries: 2 })
    const parsed = parseOfferFromHtml(html, target.parseConfig)

    return {
      monitoredUrlId: target.id,
      variantId: target.variantId,
      retailerId: target.retailerId,
      productUrl: target.productUrl,
      status: 'success',
      message: 'OK',
      parsedOffer: parsed,
    }
  } catch (error) {
    return {
      monitoredUrlId: target.id,
      variantId: target.variantId,
      retailerId: target.retailerId,
      productUrl: target.productUrl,
      status: 'failed',
      message: asErrorMessage(error),
    }
  }
}

async function runWithConcurrency<T, R>(
  items: T[],
  limit: number,
  worker: (item: T) => Promise<R>,
): Promise<R[]> {
  const results: R[] = []
  let cursor = 0

  async function next() {
    if (cursor >= items.length) return
    const index = cursor
    cursor += 1
    results[index] = await worker(items[index]!)
    await next()
  }

  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, () => next()))
  return results
}

export async function runIngestion(triggeredBy = 'manual'): Promise<RunSummary> {
  const { runId, startedAt } = await startRun(triggeredBy)
  const targets = await loadTargets()

  const items = await runWithConcurrency(targets, MAX_CONCURRENCY, async (target) => {
    const result = await processTarget(target)

    if (result.status === 'success') {
      try {
        await saveOfferAndSnapshot(result)
      } catch (error) {
        result.status = 'failed'
        result.message = asErrorMessage(error)
        result.parsedOffer = undefined
      }
    }

    await saveRunItem(runId, result)
    return result
  })

  const success = items.filter((item) => item.status === 'success').length
  const failed = items.length - success
  const status: 'success' | 'failed' = failed > 0 ? 'failed' : 'success'
  const finishedAt = new Date().toISOString()

  await finishRun(runId, status, finishedAt)

  return {
    runId,
    status,
    total: items.length,
    success,
    failed,
    startedAt,
    finishedAt,
    items,
  }
}

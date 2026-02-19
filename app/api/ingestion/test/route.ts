import { NextResponse } from 'next/server'
import { fetchHtmlWithRetry } from '@/lib/ingestion/fetcher'
import { parseOfferFromHtml } from '@/lib/ingestion/parser'
import type { ParseConfig } from '@/lib/ingestion/types'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

type TestRequestBody = {
  productUrl?: string
  parseConfig?: ParseConfig
}

export async function POST(req: Request) {
  let body: TestRequestBody

  try {
    body = (await req.json()) as TestRequestBody
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 })
  }

  if (!body.productUrl) {
    return NextResponse.json({ error: 'productUrl is required' }, { status: 400 })
  }

  try {
    const html = await fetchHtmlWithRetry(body.productUrl, { timeoutMs: 10000, retries: 1 })
    const parsed = parseOfferFromHtml(html, body.parseConfig ?? null)
    return NextResponse.json({ ok: true, parsed })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Crawl test failed'
    return NextResponse.json({ ok: false, error: message }, { status: 400 })
  }
}

import { NextResponse } from 'next/server'
import { testKeywordSearch } from '@/lib/ingestion/keywordPipeline'
import { parseCoupangSearchHtml } from '@/lib/ingestion/coupangSearch'
import { readFile } from 'node:fs/promises'
import path from 'node:path'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

type TestBody = {
  keyword?: string
  limit?: number
  useSampleHtml?: boolean
}

export async function POST(req: Request) {
  let body: TestBody
  try {
    body = (await req.json()) as TestBody
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 })
  }

  try {
    if (body.useSampleHtml) {
      const samplePath = path.join(process.cwd(), 'sample.html')
      const html = await readFile(samplePath, 'utf-8')
      const items = parseCoupangSearchHtml(html, body.limit ?? 10)
      return NextResponse.json({ ok: true, items, source: 'sample.html' })
    }

    const keyword = body.keyword?.trim()
    if (!keyword) {
      return NextResponse.json({ error: 'keyword is required' }, { status: 400 })
    }

    const items = await testKeywordSearch(keyword, body.limit ?? 10)
    return NextResponse.json({ ok: true, items })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Keyword test failed'
    return NextResponse.json({ ok: false, error: message }, { status: 400 })
  }
}

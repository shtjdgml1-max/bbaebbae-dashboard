import { NextResponse } from 'next/server'
import { runKeywordSearch } from '@/lib/ingestion/keywordPipeline'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

function isAuthorized(req: Request) {
  const secret = process.env.INGESTION_API_KEY
  if (!secret) return true
  const incoming = req.headers.get('x-ingestion-key')
  return incoming === secret
}

export async function POST(req: Request) {
  if (!isAuthorized(req)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  try {
    const summary = await runKeywordSearch()
    return NextResponse.json({ ok: true, summary })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Keyword ingestion failed'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

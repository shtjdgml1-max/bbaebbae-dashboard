import { NextResponse } from 'next/server'
import { runIngestion } from '@/lib/ingestion/pipeline'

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
    const summary = await runIngestion('api')
    return NextResponse.json(summary)
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown ingestion error'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

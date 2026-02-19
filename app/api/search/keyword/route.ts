import { NextResponse } from 'next/server'
import { createSupabaseAdminClient } from '@/lib/supabaseClient'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

type KeywordBody = {
  keyword?: string
  maxResults?: number
}

export async function POST(req: Request) {
  let body: KeywordBody
  try {
    body = (await req.json()) as KeywordBody
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 })
  }

  const keyword = body.keyword?.trim()
  if (!keyword) {
    return NextResponse.json({ error: 'keyword is required' }, { status: 400 })
  }

  const supabase = createSupabaseAdminClient()
  const existing = await supabase
    .from('search_keywords')
    .select('id')
    .eq('keyword', keyword)
    .limit(1)
    .maybeSingle()

  if (existing.error) {
    return NextResponse.json({ error: existing.error.message }, { status: 500 })
  }

  if (existing.data?.id) {
    const update = await supabase
      .from('search_keywords')
      .update({ enabled: true, max_results: body.maxResults ?? null })
      .eq('id', existing.data.id)

    if (update.error) {
      return NextResponse.json({ error: update.error.message }, { status: 500 })
    }

    return NextResponse.json({ ok: true, id: existing.data.id })
  }

  const insert = await supabase
    .from('search_keywords')
    .insert({
      id: crypto.randomUUID(),
      keyword,
      enabled: true,
      max_results: body.maxResults ?? null,
    })
    .select('id')
    .single()

  if (insert.error) {
    return NextResponse.json({ error: insert.error.message }, { status: 500 })
  }

  return NextResponse.json({ ok: true, id: insert.data.id })
}

import { NextResponse } from 'next/server'
import { createSupabaseAdminClient } from '@/lib/supabaseClient'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET() {
  const supabase = createSupabaseAdminClient()

  const { data: keywords, error: keywordError } = await supabase
    .from('search_keywords')
    .select('id, keyword, enabled, max_results, created_at')
    .order('created_at', { ascending: false })

  if (keywordError) {
    return NextResponse.json({ error: keywordError.message }, { status: 500 })
  }

  const keywordIds = (keywords ?? []).map((row: any) => row.id)
  const resultsByKeyword: Record<string, any[]> = {}

  for (const keywordId of keywordIds) {
    const { data: results, error: resultError } = await supabase
      .from('search_results')
      .select('product_name, product_url, price, rank, retailer, checked_at')
      .eq('keyword_id', keywordId)
      .order('checked_at', { ascending: false })
      .limit(10)

    if (resultError) {
      return NextResponse.json({ error: resultError.message }, { status: 500 })
    }

    resultsByKeyword[keywordId] = results ?? []
  }

  return NextResponse.json({
    ok: true,
    keywords: keywords ?? [],
    resultsByKeyword,
  })
}

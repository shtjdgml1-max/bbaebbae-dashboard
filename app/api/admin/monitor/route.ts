import { NextResponse } from 'next/server'
import { createSupabaseAdminClient } from '@/lib/supabaseClient'
import type { ParseConfig } from '@/lib/ingestion/types'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

type MonitorBody = {
  productName?: string
  variantName?: string
  retailerId?: string
  productUrl?: string
  parseConfig?: ParseConfig
}

const RETAILER_NAME_BY_CODE: Record<string, string> = {
  coupang: '쿠팡',
  '11st': '11번가',
  gmarket: 'G마켓',
}

function normalizeRetailerName(retailerId: string) {
  return RETAILER_NAME_BY_CODE[retailerId] ?? retailerId
}

export async function POST(req: Request) {
  let body: MonitorBody
  try {
    body = (await req.json()) as MonitorBody
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 })
  }

  const productName = body.productName?.trim()
  const variantName = body.variantName?.trim() || '기본'
  const retailerIdRaw = body.retailerId?.trim()
  const productUrl = body.productUrl?.trim()
  const parseConfig = body.parseConfig ?? null

  if (!productName || !retailerIdRaw || !productUrl) {
    return NextResponse.json(
      { error: 'productName, retailerId, productUrl are required' },
      { status: 400 },
    )
  }

  const retailerName = normalizeRetailerName(retailerIdRaw)
  const supabase = createSupabaseAdminClient()

  const productLookup = await supabase
    .from('products')
    .select('id')
    .eq('name', productName)
    .limit(1)
    .maybeSingle()
  if (productLookup.error) {
    return NextResponse.json({ error: productLookup.error.message }, { status: 500 })
  }

  let productId = productLookup.data?.id as string | undefined
  if (!productId) {
    const insertProduct = await supabase
      .from('products')
      .insert({ id: crypto.randomUUID(), name: productName, brand: '롯데' })
      .select('id')
      .single()
    if (insertProduct.error) {
      return NextResponse.json({ error: insertProduct.error.message }, { status: 500 })
    }
    productId = insertProduct.data.id as string
  }

  const variantLookup = await supabase
    .from('product_variants')
    .select('id')
    .eq('product_id', productId)
    .eq('variant_name', variantName)
    .limit(1)
    .maybeSingle()
  if (variantLookup.error) {
    return NextResponse.json({ error: variantLookup.error.message }, { status: 500 })
  }

  let variantId = variantLookup.data?.id as string | undefined
  if (!variantId) {
    const insertVariant = await supabase
      .from('product_variants')
      .insert({
        id: crypto.randomUUID(),
        product_id: productId,
        variant_name: variantName,
      })
      .select('id')
      .single()
    if (insertVariant.error) {
      return NextResponse.json({ error: insertVariant.error.message }, { status: 500 })
    }
    variantId = insertVariant.data.id as string
  }

  const retailerLookup = await supabase
    .from('retailers')
    .select('id')
    .eq('name', retailerName)
    .limit(1)
    .maybeSingle()
  if (retailerLookup.error) {
    return NextResponse.json({ error: retailerLookup.error.message }, { status: 500 })
  }

  let retailerId = retailerLookup.data?.id as string | undefined
  if (!retailerId) {
    const insertRetailer = await supabase
      .from('retailers')
      .insert({
        id: crypto.randomUUID(),
        name: retailerName,
      })
      .select('id')
      .single()
    if (insertRetailer.error) {
      return NextResponse.json({ error: insertRetailer.error.message }, { status: 500 })
    }
    retailerId = insertRetailer.data.id as string
  }

  const existing = await supabase
    .from('monitored_urls')
    .select('id')
    .eq('variant_id', variantId)
    .eq('retailer_id', retailerId)
    .eq('product_url', productUrl)
    .limit(1)
    .maybeSingle()
  if (existing.error) {
    return NextResponse.json({ error: existing.error.message }, { status: 500 })
  }

  if (!existing.data?.id) {
    const insertMonitored = await supabase.from('monitored_urls').insert({
      id: crypto.randomUUID(),
      variant_id: variantId,
      retailer_id: retailerId,
      product_url: productUrl,
      parse_config: parseConfig,
    })

    if (insertMonitored.error) {
      return NextResponse.json({ error: insertMonitored.error.message }, { status: 500 })
    }
  }

  return NextResponse.json({
    ok: true,
    productId,
    variantId,
    retailerId,
  })
}

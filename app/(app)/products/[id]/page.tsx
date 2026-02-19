import Link from 'next/link'
import { notFound } from 'next/navigation'
import { createSupabaseClient } from '@/lib/supabaseClient'

type ProductDetail = {
  id: string
  name: string
  variantName: string
}

type Offer = {
  id: string
  retailerName: string
  priceItem: number
  priceShipping: number
  priceFinal: number
  isInStock: boolean
  checkedAt: string
  buyUrl: string
}

async function getProductDetail(variantId: string): Promise<{
  product: ProductDetail | null
  offers: Offer[]
}> {
  const supabase = createSupabaseClient()

  const { data: variant, error: variantError } = await supabase
    .from('product_variants')
    .select(
      `
      id,
      variant_name,
      products ( name )
    `,
    )
    .eq('id', variantId)
    .single()

  if (variantError || !variant || !variant.products) {
    return { product: null, offers: [] }
  }

  const { data: offersData, error: offersError } = await supabase
    .from('offers')
    .select(
      `
      id,
      price_item,
      price_shipping,
      price_final,
      is_in_stock,
      checked_at,
      retailer_id,
      retailers ( name )
    `,
    )
    .eq('variant_id', variantId)
    .order('price_final', { ascending: true })

  if (offersError || !offersData) {
    // eslint-disable-next-line no-console
    console.error('Failed to load offers', offersError)
    return {
      product: {
        id: variant.id,
        name: variant.products.name,
        variantName: variant.variant_name,
      },
      offers: [],
    }
  }

  const { data: urlsData } = await supabase
    .from('monitored_urls')
    .select('variant_id, retailer_id, product_url')
    .eq('variant_id', variantId)

  const urlMap = new Map<string, string>()
  for (const row of (urlsData as any[]) ?? []) {
    const key = `${row.variant_id}:${row.retailer_id}`
    if (!urlMap.has(key)) {
      urlMap.set(key, row.product_url as string)
    }
  }

  const offers: Offer[] = (offersData as any[]).map((row) => {
    const retailer = row.retailers
    const key = `${variantId}:${row.retailer_id}`
    const buyUrl = urlMap.get(key) ?? '#'

    return {
      id: row.id as string,
      retailerName: retailer?.name ?? '알 수 없음',
      priceItem: row.price_item,
      priceShipping: row.price_shipping,
      priceFinal: row.price_final,
      isInStock: row.is_in_stock,
      checkedAt: row.checked_at,
      buyUrl,
    }
  })

  return {
    product: {
      id: variant.id,
      name: variant.products.name,
      variantName: variant.variant_name,
    },
    offers,
  }
}

export default async function ProductDetailPage({
  params,
}: {
  params: { id: string }
}) {
  const { product, offers } = await getProductDetail(params.id)

  if (!product) {
    notFound()
  }

  const lowestOffer = offers.at(0)

  return (
    <main className="mx-auto flex w-full max-w-4xl flex-col gap-6 px-4 py-6">
      <header className="flex flex-col gap-2">
        <p className="text-xs text-muted-foreground">제품 상세 가격 비교</p>
        <h1 className="text-2xl font-semibold tracking-tight">
          {product.name}{' '}
          <span className="text-base text-muted-foreground">
            ({product.variantName})
          </span>
        </h1>
      </header>

      {/* 현재 최저가 / 구매 버튼 */}
      {lowestOffer && (
        <section className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-background p-4">
          <div>
            <p className="text-xs text-muted-foreground">현재 최저가</p>
            <p className="mt-1 text-2xl font-semibold">
              {lowestOffer.priceFinal.toLocaleString()}원{' '}
              <span className="text-sm font-normal text-muted-foreground">
                ({lowestOffer.retailerName})
              </span>
            </p>
          </div>
          <Link
            href={lowestOffer.buyUrl}
            target="_blank"
            className="inline-flex h-9 items-center justify-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground shadow hover:bg-primary/90"
          >
            최저가로 구매하기
          </Link>
        </section>
      )}

      {/* 판매처별 가격 테이블 */}
      <section className="overflow-hidden rounded-lg border bg-background">
        <table className="w-full border-collapse text-sm">
          <thead className="bg-muted/60">
            <tr className="border-b">
              <th className="px-3 py-2 text-left font-medium">판매처</th>
              <th className="px-3 py-2 text-right font-medium">상품가</th>
              <th className="px-3 py-2 text-right font-medium">배송비</th>
              <th className="px-3 py-2 text-right font-medium">최종가</th>
              <th className="px-3 py-2 text-center font-medium">재고</th>
              <th className="px-3 py-2 text-center font-medium">구매</th>
            </tr>
          </thead>
          <tbody>
            {offers.map((offer) => (
              <tr key={offer.id} className="border-b last:border-0">
                <td className="px-3 py-2">{offer.retailerName}</td>
                <td className="px-3 py-2 text-right">
                  {offer.priceItem.toLocaleString()}원
                </td>
                <td className="px-3 py-2 text-right">
                  {offer.priceShipping.toLocaleString()}원
                </td>
                <td className="px-3 py-2 text-right font-medium">
                  {offer.priceFinal.toLocaleString()}원
                </td>
                <td className="px-3 py-2 text-center">
                  {offer.isInStock ? (
                    <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-700">
                      재고 있음
                    </span>
                  ) : (
                    <span className="rounded-full bg-destructive/10 px-2 py-0.5 text-xs font-medium text-destructive">
                      품절
                    </span>
                  )}
                </td>
                <td className="px-3 py-2 text-center">
                  <Link
                    href={offer.buyUrl}
                    target="_blank"
                    className="inline-flex h-8 items-center justify-center rounded-md border px-3 text-xs font-medium"
                  >
                    이동
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {/* TODO: 가격 추이 그래프 (price_snapshots 기반 차트) */}
    </main>
  )
}


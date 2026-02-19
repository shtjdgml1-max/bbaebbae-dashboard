import Link from 'next/link'
import { createSupabaseClient } from '@/lib/supabaseClient'

type DashboardProduct = {
  variantId: string
  name: string
  variantName: string
  lowestPrice: number
  lowestRetailer: string
  isInStock: boolean
  lastCheckedAt: string
}

type KeywordResult = {
  keyword: string
  productName: string
  productUrl: string
  price: number
  rank: number
  checkedAt: string
}

async function getDashboardData() {
  const supabase = createSupabaseClient()

  // 최신 offers 기준으로 variant 별 최저가 계산
  const { data, error } = await supabase
    .from('offers')
    .select(
      `
      id,
      price_final,
      is_in_stock,
      checked_at,
      variant_id,
      retailers ( name ),
      product_variants (
        id,
        variant_name,
        products ( name )
      )
    `,
    )
    .order('checked_at', { ascending: false })
    .limit(200)

  if (error || !data) {
    // eslint-disable-next-line no-console
    console.error('Failed to load dashboard data', error)
    return {
      products: [] as DashboardProduct[],
      totalProducts: 0,
      retailerCount: 0,
      lastUpdated: '데이터 없음',
    }
  }

  const productMap = new Map<string, DashboardProduct>()

  for (const row of data as any[]) {
    const variant = row.product_variants
    const product = variant?.products
    const retailer = row.retailers

    if (!variant || !product || !retailer) continue

    const key = variant.id as string
    const existing = productMap.get(key)

    const candidate: DashboardProduct = {
      variantId: variant.id,
      name: product.name,
      variantName: variant.variant_name,
      lowestPrice: row.price_final,
      lowestRetailer: retailer.name,
      isInStock: row.is_in_stock,
      lastCheckedAt: row.checked_at,
    }

    if (!existing || candidate.lowestPrice < existing.lowestPrice) {
      productMap.set(key, candidate)
    }
  }

  const products = Array.from(productMap.values())
  const totalProducts = products.length
  const retailerCount = new Set(products.map((p) => p.lowestRetailer)).size
  const lastUpdated =
    products.length > 0 ? products[0]!.lastCheckedAt : '데이터 없음'

  const { data: keywordResults } = await supabase
    .from('search_results')
    .select(
      `
      product_name,
      product_url,
      price,
      rank,
      checked_at,
      search_keywords ( keyword )
    `,
    )
    .order('checked_at', { ascending: false })
    .limit(30)

  const keywordItems: KeywordResult[] =
    (keywordResults as any[] | null)?.map((row) => ({
      keyword: row.search_keywords?.keyword ?? 'unknown',
      productName: row.product_name,
      productUrl: row.product_url,
      price: row.price,
      rank: row.rank,
      checkedAt: row.checked_at,
    })) ?? []

  return { products, totalProducts, retailerCount, lastUpdated, keywordItems }
}

export default async function DashboardPage() {
  const { products, totalProducts, retailerCount, lastUpdated, keywordItems } =
    await getDashboardData()
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-6">
      {/* 상단 네비게이션 */}
      <header className="flex flex-col items-start justify-between gap-3 md:flex-row md:items-center">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            빼빼로 가격 모니터링 대시보드
          </h1>
          <p className="text-sm text-muted-foreground">
            종류별 최저가와 판매처를 한눈에 확인하세요.
          </p>
        </div>
        <div className="flex items-center gap-3 text-sm">
          <span className="text-muted-foreground">
            마지막 갱신 시각: <span className="font-medium">{lastUpdated}</span>
          </span>
          <button className="inline-flex h-8 items-center rounded-md border px-3 text-xs font-medium">
            로그아웃
          </button>
        </div>
      </header>

      {/* KPI 카드 */}
      <section className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="rounded-lg border bg-background p-4">
          <p className="text-xs text-muted-foreground">전체 제품 수</p>
          <p className="mt-2 text-2xl font-semibold">{totalProducts}</p>
        </div>
        <div className="rounded-lg border bg-background p-4">
          <p className="text-xs text-muted-foreground">모니터링 판매처 수</p>
          <p className="mt-2 text-2xl font-semibold">{retailerCount}</p>
        </div>
        <div className="rounded-lg border bg-background p-4">
          <p className="text-xs text-muted-foreground">마지막 갱신 시각</p>
          <p className="mt-2 text-xl font-semibold">{lastUpdated}</p>
        </div>
      </section>

      {/* 필터 영역 */}
      <section className="flex flex-wrap items-center gap-3">
        <div className="flex-1 min-w-[180px]">
          <input
            className="flex h-9 w-full rounded-md border border-input bg-background px-3 text-sm shadow-sm outline-none ring-offset-background placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            placeholder="제품명으로 검색"
          />
        </div>
        <select className="h-9 rounded-md border border-input bg-background px-2 text-sm">
          <option value="">전체 판매처</option>
          <option value="coupang">쿠팡</option>
          <option value="11st">11번가</option>
          <option value="gmarket">G마켓</option>
        </select>
        <select className="h-9 rounded-md border border-input bg-background px-2 text-sm">
          <option value="price">최저가 순</option>
          <option value="recent">최근 갱신 순</option>
        </select>
      </section>

      {/* 제품 리스트 */}
      <section className="overflow-hidden rounded-lg border bg-background">
        <table className="w-full border-collapse text-sm">
          <thead className="bg-muted/60">
            <tr className="border-b">
              <th className="px-3 py-2 text-left font-medium">제품명</th>
              <th className="px-3 py-2 text-left font-medium">규격</th>
              <th className="px-3 py-2 text-right font-medium">최저가</th>
              <th className="px-3 py-2 text-left font-medium">판매처</th>
              <th className="px-3 py-2 text-center font-medium">품절 여부</th>
              <th className="px-3 py-2 text-center font-medium">상세</th>
            </tr>
          </thead>
          <tbody>
            {products.map((product) => (
              <tr key={product.variantId} className="border-b last:border-0">
                <td className="px-3 py-2">{product.name}</td>
                <td className="px-3 py-2 text-muted-foreground">
                  {product.variantName}
                </td>
                <td className="px-3 py-2 text-right">
                  {product.lowestPrice.toLocaleString()}원
                </td>
                <td className="px-3 py-2">{product.lowestRetailer}</td>
                <td className="px-3 py-2 text-center">
                  {product.isInStock ? (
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
                    href={`/products/${product.variantId}`}
                    className="inline-flex h-8 items-center justify-center rounded-md border px-3 text-xs font-medium"
                  >
                    상세 보기
                  </Link>
                </td>
              </tr>
            ))}
            {products.length === 0 && (
              <tr>
                <td
                  colSpan={6}
                  className="px-3 py-6 text-center text-sm text-muted-foreground"
                >
                  아직 모니터링 중인 제품이 없습니다. 관리자 화면에서 모니터링을 등록하세요.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </section>

      <section className="overflow-hidden rounded-lg border bg-background">
        <div className="border-b px-4 py-3">
          <h2 className="text-sm font-semibold">키워드 검색 결과</h2>
          <p className="text-xs text-muted-foreground">
            최근 수집된 검색 결과 (상위 30건)
          </p>
        </div>
        <table className="w-full border-collapse text-sm">
          <thead className="bg-muted/60">
            <tr className="border-b">
              <th className="px-3 py-2 text-left font-medium">키워드</th>
              <th className="px-3 py-2 text-left font-medium">상품명</th>
              <th className="px-3 py-2 text-right font-medium">가격</th>
              <th className="px-3 py-2 text-right font-medium">순위</th>
            </tr>
          </thead>
          <tbody>
            {keywordItems.map((item, index) => (
              <tr key={`${item.productUrl}-${index}`} className="border-b last:border-0">
                <td className="px-3 py-2 text-muted-foreground">{item.keyword}</td>
                <td className="px-3 py-2">
                  <a
                    className="text-blue-600 underline"
                    href={item.productUrl}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {item.productName}
                  </a>
                </td>
                <td className="px-3 py-2 text-right">
                  {item.price.toLocaleString()}원
                </td>
                <td className="px-3 py-2 text-right">{item.rank}</td>
              </tr>
            ))}
            {keywordItems.length === 0 && (
              <tr>
                <td
                  colSpan={4}
                  className="px-3 py-6 text-center text-sm text-muted-foreground"
                >
                  키워드 수집 결과가 없습니다.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </section>
    </main>
  )
}

'use client'

import { useEffect, useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

type KeywordRow = {
  id: string
  keyword: string
  enabled: boolean
  max_results: number | null
  created_at: string
}

type ResultRow = {
  product_name: string
  product_url: string
  price: number
  rank: number
  retailer: string
  checked_at: string
}

type OverviewResponse = {
  ok: boolean
  keywords: KeywordRow[]
  resultsByKeyword: Record<string, ResultRow[]>
}

export function KeywordMonitor() {
  const [keyword, setKeyword] = useState('')
  const [maxResults, setMaxResults] = useState('20')
  const [useSample, setUseSample] = useState(false)
  const [message, setMessage] = useState('')
  const [overview, setOverview] = useState<OverviewResponse | null>(null)
  const [loading, setLoading] = useState(false)

  async function loadOverview() {
    const response = await fetch('/api/search/overview')
    const data = (await response.json()) as OverviewResponse
    if (!response.ok) {
      throw new Error((data as any)?.error ?? 'Failed to load overview')
    }
    setOverview(data)
  }

  useEffect(() => {
    loadOverview().catch((error) => setMessage(error.message))
  }, [])

  async function handleRegister() {
    setMessage('')
    setLoading(true)
    try {
      const response = await fetch('/api/search/keyword', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          keyword,
          maxResults: Number.isFinite(Number(maxResults)) ? Number(maxResults) : 20,
        }),
      })
      const data = await response.json()
      if (!response.ok) {
        throw new Error(data?.error ?? '키워드 등록 실패')
      }
      await loadOverview()
      setMessage('키워드 등록 완료')
    } catch (error) {
      setMessage(error instanceof Error ? error.message : '알 수 없는 오류')
    } finally {
      setLoading(false)
    }
  }

  async function handleRun() {
    setMessage('')
    setLoading(true)
    try {
      const response = await fetch('/api/search/run', { method: 'POST' })
      const data = await response.json()
      if (!response.ok) {
        throw new Error(data?.error ?? '수집 실행 실패')
      }
      await loadOverview()
      setMessage('수집 실행 완료')
    } catch (error) {
      setMessage(error instanceof Error ? error.message : '알 수 없는 오류')
    } finally {
      setLoading(false)
    }
  }

  async function handleTest() {
    setMessage('')
    setLoading(true)
    try {
      const response = await fetch('/api/search/test', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(
          useSample ? { useSampleHtml: true, limit: 5 } : { keyword, limit: 5 },
        ),
      })
      const data = await response.json()
      if (!response.ok) {
        throw new Error(data?.error ?? '키워드 테스트 실패')
      }
      const sourceLabel = data.source ? ` (${data.source})` : ''
      setMessage(`테스트 성공: ${data.items?.length ?? 0}건${sourceLabel}`)
    } catch (error) {
      setMessage(error instanceof Error ? error.message : '알 수 없는 오류')
    } finally {
      setLoading(false)
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>키워드 모니터링</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-[1.4fr_0.6fr]">
          <div className="space-y-1.5">
            <Label htmlFor="keyword">키워드</Label>
            <Input
              id="keyword"
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              placeholder="예: 빼빼로 오리지널 54g"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="maxResults">수집 개수</Label>
            <Input
              id="maxResults"
              value={maxResults}
              onChange={(e) => setMaxResults(e.target.value)}
              placeholder="20"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" onClick={handleRegister} disabled={loading || !keyword.trim()}>
            키워드 등록
          </Button>
          <Button type="button" variant="outline" onClick={handleTest} disabled={loading || !keyword.trim()}>
            키워드 테스트
          </Button>
          <Button type="button" variant="secondary" onClick={handleRun} disabled={loading}>
            수집 실행
          </Button>
          <label className="ml-auto flex items-center gap-2 text-xs text-muted-foreground">
            <input
              type="checkbox"
              checked={useSample}
              onChange={(e) => setUseSample(e.target.checked)}
            />
            샘플 HTML로 테스트
          </label>
        </div>

        {message && <p className="text-sm text-muted-foreground">{message}</p>}

        <div className="space-y-4">
          {(overview?.keywords ?? []).length === 0 && (
            <p className="text-sm text-muted-foreground">등록된 키워드가 없습니다.</p>
          )}

          {(overview?.keywords ?? []).map((row) => {
            const results = overview?.resultsByKeyword?.[row.id] ?? []
            return (
              <div key={row.id} className="rounded-md border p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-medium">{row.keyword}</p>
                    <p className="text-xs text-muted-foreground">
                      max {row.max_results ?? 20} · {row.enabled ? 'enabled' : 'disabled'}
                    </p>
                  </div>
                  <div className="text-xs text-muted-foreground">
                    최신 {results.length}건
                  </div>
                </div>

                <div className="mt-3 overflow-hidden rounded-md border">
                  <table className="w-full border-collapse text-xs">
                    <thead className="bg-muted/60">
                      <tr>
                        <th className="px-2 py-1 text-left">상품명</th>
                        <th className="px-2 py-1 text-right">가격</th>
                        <th className="px-2 py-1 text-right">순위</th>
                      </tr>
                    </thead>
                    <tbody>
                      {results.map((result) => (
                        <tr key={`${row.id}-${result.product_url}`} className="border-b last:border-0">
                          <td className="px-2 py-1">
                            <a
                              className="text-blue-600 underline"
                              href={result.product_url}
                              target="_blank"
                              rel="noreferrer"
                            >
                              {result.product_name}
                            </a>
                          </td>
                          <td className="px-2 py-1 text-right">
                            {result.price.toLocaleString()}원
                          </td>
                          <td className="px-2 py-1 text-right">{result.rank}</td>
                        </tr>
                      ))}
                      {results.length === 0 && (
                        <tr>
                          <td className="px-2 py-2 text-center text-muted-foreground" colSpan={3}>
                            결과 없음
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )
          })}
        </div>
      </CardContent>
    </Card>
  )
}

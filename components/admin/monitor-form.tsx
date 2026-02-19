'use client'

import { useState, type FormEvent } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'

type MonitorFormValues = {
  productName: string
  variantName: string
  retailerId: string
  productUrl: string
  parseConfig: string
}

const initialValues: MonitorFormValues = {
  productName: '',
  variantName: '',
  retailerId: '',
  productUrl: '',
  parseConfig: '{\n  "priceRegex": "판매가[^0-9]*([0-9,]+)원",\n  "shippingRegex": "배송비[^0-9]*([0-9,]+)원"\n}',
}

export function MonitorForm() {
  const [values, setValues] = useState<MonitorFormValues>(initialValues)
  const [isTesting, setIsTesting] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [message, setMessage] = useState<string>('')

  function handleChange<K extends keyof MonitorFormValues>(key: K, value: MonitorFormValues[K]) {
    setValues((prev) => ({ ...prev, [key]: value }))
  }

  function parseConfigText() {
    if (!values.parseConfig.trim()) return null

    try {
      return JSON.parse(values.parseConfig)
    } catch {
      throw new Error('파싱 설정(JSON) 형식이 올바르지 않습니다.')
    }
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setMessage('')
    setIsSubmitting(true)

    try {
      const parseConfig = parseConfigText()
      const response = await fetch('/api/admin/monitor', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          productName: values.productName,
          variantName: values.variantName,
          retailerId: values.retailerId,
          productUrl: values.productUrl,
          parseConfig,
        }),
      })

      const data = await response.json()
      if (!response.ok) {
        throw new Error(data?.error ?? '등록에 실패했습니다.')
      }

      setMessage('모니터링 대상 등록이 완료되었습니다.')
    } catch (error) {
      setMessage(error instanceof Error ? error.message : '알 수 없는 오류가 발생했습니다.')
    } finally {
      setIsSubmitting(false)
    }
  }

  async function handleTest() {
    setMessage('')
    setIsTesting(true)
    try {
      const parseConfig = parseConfigText()
      const response = await fetch('/api/ingestion/test', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          productUrl: values.productUrl,
          parseConfig,
        }),
      })
      const data = await response.json()
      if (!response.ok || !data?.ok) {
        throw new Error(data?.error ?? '수집 테스트에 실패했습니다.')
      }

      setMessage(
        `테스트 성공: 상품가 ${data.parsed.priceItem.toLocaleString()}원, 배송비 ${data.parsed.priceShipping.toLocaleString()}원`,
      )
    } catch (error) {
      setMessage(error instanceof Error ? error.message : '알 수 없는 오류가 발생했습니다.')
    } finally {
      setIsTesting(false)
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>모니터링 대상 등록</CardTitle>
      </CardHeader>
      <CardContent>
        <form className="space-y-4" onSubmit={handleSubmit}>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="productName">제품명</Label>
              <Input
                id="productName"
                value={values.productName}
                onChange={(e) => handleChange('productName', e.target.value)}
                placeholder="예: 빼빼로 오리지널"
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="variantName">규격/옵션명</Label>
              <Input
                id="variantName"
                value={values.variantName}
                onChange={(e) => handleChange('variantName', e.target.value)}
                placeholder="예: 54g"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="retailer">판매처</Label>
              <Select
                value={values.retailerId}
                onValueChange={(value) => handleChange('retailerId', value)}
              >
                <SelectTrigger id="retailer">
                  <SelectValue placeholder="판매처 선택" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="coupang">쿠팡</SelectItem>
                  <SelectItem value="11st">11번가</SelectItem>
                  <SelectItem value="gmarket">G마켓</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="productUrl">상품 URL</Label>
              <Input
                id="productUrl"
                type="url"
                value={values.productUrl}
                onChange={(e) => handleChange('productUrl', e.target.value)}
                placeholder="https://"
                required
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="parseConfig">파싱 설정(JSON)</Label>
            <Textarea
              id="parseConfig"
              value={values.parseConfig}
              onChange={(e) => handleChange('parseConfig', e.target.value)}
              rows={7}
            />
          </div>

          {message && <p className="text-sm text-muted-foreground">{message}</p>}

          <div className="flex items-center justify-between gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={handleTest}
              disabled={isTesting || !values.productUrl}
            >
              {isTesting ? '수집 테스트 중...' : '수집 테스트'}
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? '등록 중...' : '모니터링 등록'}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  )
}

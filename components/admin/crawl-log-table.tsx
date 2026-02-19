import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Badge } from '@/components/ui/badge'

type CrawlLogItem = {
  id: string
  startedAt: string
  finishedAt?: string | null
  variantName: string
  retailerName: string
  status: 'success' | 'failed' | 'running'
  message?: string | null
}

// TODO: ingestion_runs / ingestion_run_items, monitored_urls, product_variants 조인 결과를 연결
const mockLogs: CrawlLogItem[] = [
  {
    id: '1',
    startedAt: '2026-02-19 10:00',
    finishedAt: '2026-02-19 10:00',
    variantName: '빼빼로 오리지널 54g',
    retailerName: '쿠팡',
    status: 'success',
    message: '정상 수집',
  },
  {
    id: '2',
    startedAt: '2026-02-19 10:00',
    finishedAt: '2026-02-19 10:00',
    variantName: '빼빼로 아몬드 54g',
    retailerName: '11번가',
    status: 'failed',
    message: '상품 구조 변경으로 인한 파싱 실패',
  },
]

function StatusBadge({ status }: { status: CrawlLogItem['status'] }) {
  switch (status) {
    case 'success':
      return <Badge className="bg-emerald-500 hover:bg-emerald-500">성공</Badge>
    case 'failed':
      return <Badge variant="destructive">실패</Badge>
    case 'running':
      return <Badge className="bg-blue-500 hover:bg-blue-500">진행 중</Badge>
  }
}

export function CrawlLogTable() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>수집 로그</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-[160px]">시작 시각</TableHead>
              <TableHead className="w-[160px]">종료 시각</TableHead>
              <TableHead>제품 (규격)</TableHead>
              <TableHead>판매처</TableHead>
              <TableHead className="w-[80px]">결과</TableHead>
              <TableHead>메시지</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {mockLogs.map((log) => (
              <TableRow key={log.id}>
                <TableCell>{log.startedAt}</TableCell>
                <TableCell>{log.finishedAt ?? '-'}</TableCell>
                <TableCell>{log.variantName}</TableCell>
                <TableCell>{log.retailerName}</TableCell>
                <TableCell>
                  <StatusBadge status={log.status} />
                </TableCell>
                <TableCell className="max-w-[260px] truncate" title={log.message ?? ''}>
                  {log.message ?? '-'}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  )
}


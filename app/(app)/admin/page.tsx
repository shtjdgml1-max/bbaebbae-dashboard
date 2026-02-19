import { MonitorForm } from '@/components/admin/monitor-form'
import { CrawlLogTable } from '@/components/admin/crawl-log-table'
import { KeywordMonitor } from '@/components/admin/keyword-monitor'

export default function AdminPage() {
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-8">
      <header className="flex flex-col items-start justify-between gap-3 md:flex-row md:items-center">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">관리자 설정</h1>
          <p className="text-sm text-muted-foreground">
            모니터링할 빼빼로 제품과 판매처를 등록하고, 수집 현황을 확인합니다.
          </p>
        </div>
      </header>

      <section className="grid grid-cols-1 gap-6">
        <KeywordMonitor />
      </section>

      <section className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <MonitorForm />
        <CrawlLogTable />
      </section>
    </main>
  )
}

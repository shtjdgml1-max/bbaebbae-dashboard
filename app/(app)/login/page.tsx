import Link from 'next/link'

export default function LoginPage() {
  return (
    <main className="flex min-h-screen items-center justify-center px-4">
      <div className="w-full max-w-md space-y-6 rounded-xl border bg-background p-6 shadow-sm">
        <header className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight">빼빼로 가격 모니터링 대시보드</h1>
          <p className="text-sm text-muted-foreground">
            Supabase 계정으로 로그인하여 실시간 최저가 정보를 확인하세요.
          </p>
        </header>

        <form className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="email" className="text-sm font-medium">
              이메일
            </label>
            <input
              id="email"
              type="email"
              className="flex h-9 w-full rounded-md border border-input bg-background px-3 text-sm shadow-sm outline-none ring-offset-background placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
              placeholder="you@example.com"
              required
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="password" className="text-sm font-medium">
              비밀번호
            </label>
            <input
              id="password"
              type="password"
              className="flex h-9 w-full rounded-md border border-input bg-background px-3 text-sm shadow-sm outline-none ring-offset-background placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
              required
            />
          </div>

          {/* TODO: Supabase Auth 로그인 로직 연결 */}
          <button
            type="submit"
            className="inline-flex h-9 w-full items-center justify-center rounded-md bg-primary px-3 text-sm font-medium text-primary-foreground shadow hover:bg-primary/90"
          >
            로그인
          </button>
        </form>

        <p className="text-center text-xs text-muted-foreground">
          이 대시보드는 개인용으로 설계되었습니다.{' '}
          <Link href="/dashboard" className="underline underline-offset-4">
            데모로 바로 들어가기
          </Link>
        </p>
      </div>
    </main>
  )
}


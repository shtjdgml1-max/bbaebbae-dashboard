const DEFAULT_TIMEOUT_MS = 10000

function timeoutSignal(timeoutMs: number): AbortSignal {
  const controller = new AbortController()
  setTimeout(() => controller.abort(), timeoutMs)
  return controller.signal
}

export async function fetchHtmlWithRetry(
  url: string,
  opts?: { timeoutMs?: number; retries?: number; headers?: Record<string, string> },
): Promise<string> {
  const timeoutMs = opts?.timeoutMs ?? DEFAULT_TIMEOUT_MS
  const retries = opts?.retries ?? 2
  const headers = {
    'user-agent':
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
    accept:
      'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
    ...(opts?.headers ?? {}),
  }

  let lastError: unknown
  for (let i = 0; i <= retries; i += 1) {
    try {
      const response = await fetch(url, {
        method: 'GET',
        redirect: 'follow',
        headers,
        signal: timeoutSignal(timeoutMs),
      })

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`)
      }

      return await response.text()
    } catch (error) {
      lastError = error
      if (i === retries) {
        break
      }
    }
  }

  throw lastError instanceof Error ? lastError : new Error('Fetch failed')
}

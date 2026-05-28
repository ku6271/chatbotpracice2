export type ChatRequestBody = {
  prompt: string
}

export type ChatResponse = {
  result: string
}

const CHAT_API_PATH = '/api/chat'

export async function postChat(body: ChatRequestBody): Promise<ChatResponse> {
  const response = await fetch(CHAT_API_PATH, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  })

  if (!response.ok) {
    const errorBody = (await response.json().catch(() => null)) as { error?: string } | null
    const message = errorBody?.error ?? (await response.text()) ?? '서버 요청에 실패했습니다.'
    throw new Error(message)
  }

  return response.json()
}

export async function* postChatStream(body: ChatRequestBody): AsyncGenerator<string, void, unknown> {
  const response = await fetch(CHAT_API_PATH, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  })

  if (!response.ok) {
    try {
      const errorBody = (await response.json()) as { error?: string }
      throw new Error(errorBody?.error ?? '서버 요청에 실패했습니다.')
    } catch (e) {
      throw new Error('서버 요청에 실패했습니다.')
    }
  }

  const text = await response.text()
  const lines = text.split('\n')

  for (const line of lines) {
    if (line.startsWith('data: ')) {
      const data = line.slice(6)
      if (!data) continue

      try {
        const parsed = JSON.parse(data)
        if (parsed.done) break
        if (parsed.content) {
          yield parsed.content
        }
      } catch {}
    }
  }
}

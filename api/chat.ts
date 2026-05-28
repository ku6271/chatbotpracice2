const SYSTEM_PROMPT = `너는 영어 단어 퀴즈 챗봇입니다. 사용자가 주제나 난이도(예: 여행, 음식, IT, 초급, 중급, 고급)를 입력하면 관련 영어 단어 최대 3개를 제시하고, 각 단어의 한국어 뜻과 짧은 예문을 함께 알려주세요. 답변은 한국어로 작성하고 5문장 이내로 제한해주세요. 마지막에는 한 개의 복습 퀴즈를 출제하세요. 사용자가 주제나 난이도를 명확하게 말하지 않으면 먼저 주제나 난이도를 물어보세요.`

const OPENAI_API_ENDPOINT = 'https://api.openai.com/v1/chat/completions'

function sendError(res: any, status: number, message: string) {
  res.status(status).json({ error: message })
}

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST')
    return sendError(res, 405, 'Method not allowed')
  }

  const prompt = typeof req.body?.prompt === 'string' ? req.body.prompt.trim() : ''
  if (!prompt) {
    return sendError(res, 400, 'prompt is required')
  }

  const apiKey = process.env.OPENAI_API_KEY
  if (!apiKey) {
    return sendError(res, 500, 'OPENAI_API_KEY is not configured')
  }

  try {
    const openAiResponse = await fetch(OPENAI_API_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: 'gpt-3.5-turbo',
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          { role: 'user', content: prompt },
        ],
        max_tokens: 700,
        temperature: 0.8,
      }),
    })

    if (!openAiResponse.ok) {
      let errorMessage = 'OpenAI request failed'
      try {
        const errorData = await openAiResponse.json()
        errorMessage = (errorData as any)?.error?.message || errorMessage
      } catch {
        errorMessage = await openAiResponse.text()
      }
      console.error('OpenAI API Error:', openAiResponse.status, errorMessage)
      return sendError(res, openAiResponse.status, errorMessage)
    }

    const data = await openAiResponse.json()
    const content = data?.choices?.[0]?.message?.content

    if (!content || typeof content !== 'string') {
      console.error('Invalid OpenAI response:', data)
      return sendError(res, 500, 'Invalid response from OpenAI')
    }

    // 응답을 점진적으로 전송하기 위해 SSE 형식 사용
    res.setHeader('Content-Type', 'text/event-stream')
    res.setHeader('Cache-Control', 'no-cache')
    res.setHeader('Connection', 'keep-alive')

    // 텍스트를 5글자씩 끊어서 전송 (시뮬레이션)
    const chunkSize = 5
    for (let i = 0; i < content.length; i += chunkSize) {
      const chunk = content.slice(i, i + chunkSize)
      res.write(`data: ${JSON.stringify({ content: chunk })}\n\n`)
    }

    res.write(`data: ${JSON.stringify({ done: true })}\n\n`)
    res.end()
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error'
    console.error('Handler error:', message)
    return sendError(res, 500, message)
  }
}

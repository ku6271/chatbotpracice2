import type { FormEvent } from 'react'
import { useState } from 'react'
import { postChatStream } from '../api/chat'

type ChatMessage = {
  role: 'user' | 'assistant'
  text: string
}

const initialMessages: ChatMessage[] = [
  {
    role: 'assistant',
    text: '안녕하세요! 주제나 난이도를 입력해 주시면 영어 단어와 복습 퀴즈를 만들어 드릴게요.',
  },
]

export default function Chatbot() {
  const [messages, setMessages] = useState<ChatMessage[]>(initialMessages)
  const [prompt, setPrompt] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const trimmedPrompt = prompt.trim()

    if (!trimmedPrompt) {
      setError('주제나 난이도를 입력해 주세요.')
      return
    }

    setMessages((current) => [...current, { role: 'user', text: trimmedPrompt }])
    setPrompt('')
    setError(null)
    setLoading(true)

    // assistant 메시지를 먼저 추가 (빈 상태)
    setMessages((current) => [...current, { role: 'assistant', text: '' }])

    try {
      let fullText = ''
      const stream = postChatStream({ prompt: trimmedPrompt })

      for await (const chunk of stream) {
        fullText += chunk
        // 메시지 목록의 마지막 assistant 메시지 업데이트
        setMessages((current) => {
          const newMessages = [...current]
          const lastMessage = newMessages[newMessages.length - 1]
          if (lastMessage && lastMessage.role === 'assistant') {
            lastMessage.text = fullText
          }
          return newMessages
        })
      }
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : '알 수 없는 오류가 발생했습니다.'
      setError(message)
      // 오류 발생 시 마지막 메시지 제거
      setMessages((current) => current.slice(0, -1))
    } finally {
      setLoading(false)
    }
  }

  return (
    <section className="chatbot-container">
      <div className="chatbot-panel">
        <header className="chatbot-header">
          <h1>영어 단어 퀴즈 챗봇</h1>
          <p>원하시는 주제나 난이도를 입력하면 관련 단어와 복습 퀴즈를 알려드립니다.</p>
        </header>

        <div className="chatbot-messages">
          {messages.map((message, index) => (
            <article key={index} className={`chatbot-message ${message.role}`}>
              <div className="message-role">{message.role === 'assistant' ? '챗봇' : '나'}</div>
              {message.text.split('\n').map((line, lineIndex) => (
                <p key={lineIndex}>{line}</p>
              ))}
            </article>
          ))}
        </div>

        <form className="chatbot-form" onSubmit={handleSubmit}>
          <label htmlFor="chat-prompt">주제 또는 난이도</label>
          <textarea
            id="chat-prompt"
            value={prompt}
            onChange={(event) => setPrompt(event.target.value)}
            placeholder="예: 여행 영어 초급, IT 영어 중급, 음식 영어 고급"
            rows={3}
          />
          {error && <div className="chatbot-error">{error}</div>}
          <button type="submit" disabled={loading}>
            {loading ? '생성중...' : '단어 퀴즈 받기'}
          </button>
        </form>
      </div>
    </section>
  )
}

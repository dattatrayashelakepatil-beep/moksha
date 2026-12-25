import ReactMarkdown from 'react-markdown'
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { Send, X } from 'lucide-react'

type ChatMessage = {
  role: 'user' | 'assistant'
  text: string
  isError?: boolean
}

class GuideApiError extends Error {}

// Same origin by default: production serves /api/chat from the Vercel function
// and local development proxies /api to the Express server (`npm run chat`).
// VITE_CHAT_API_URL is only needed when the backend lives on another host.
const CHAT_API_URL = (
  (import.meta.env.VITE_CHAT_API_URL as string | undefined) ?? ''
)
  .trim()
  .replace(/\/+$/, '')

const REQUEST_TIMEOUT_MS = 45_000
const TIMEOUT_MESSAGE =
  'That took longer than expected. Please try again in a moment.'
const CONNECTION_MESSAGE =
  'I am having trouble connecting right now. Please try again shortly.'

const SUGGESTIONS = [
  'What is MOKSHA X?',
  'What events and competitions are happening?',
  'How do outsiders get fest passes or register?',
  'Is official merchandise available?',
  'How do I reach NIT Agartala?',
]

/** Small phoenix sigil shared by the launcher and the panel header. */
function GuideSigil({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 48 48"
      className={className}
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M24 33c-6-3-10-9-12-16 5 4 9 6 12 7 3-1 7-3 12-7-2 7-6 13-12 16Z"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path d="M24 33V17" stroke="currentColor" strokeWidth="2" />
      <circle cx="24" cy="14.5" r="2" fill="currentColor" />
    </svg>
  )
}

export function MokshaGuide({ suppressed = false }: { suppressed?: boolean }) {
  const [isOpen, setIsOpen] = useState(false)
  const [labelVisible, setLabelVisible] = useState(false)
  const [message, setMessage] = useState('')
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [loading, setLoading] = useState(false)

  const listRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const launcherRef = useRef<HTMLButtonElement>(null)
  const wasOpenRef = useRef(false)
  const messagesRef = useRef<ChatMessage[]>([])

  useEffect(() => {
    messagesRef.current = messages
  }, [messages])

  const sendText = useCallback(async (raw: string) => {
    const userMessage = raw.trim()
    if (!userMessage || loading) return

    setMessage('')
    const history = messagesRef.current
      .filter((item) => !item.isError)
      .slice(-10)
      .map((item) => ({ role: item.role, content: item.text }))

    setMessages((prev) => [...prev, { role: 'user', text: userMessage }])
    setLoading(true)

    // Without a hard deadline a stalled backend leaves the typing dots forever.
    const controller = new AbortController()
    const timeoutId = window.setTimeout(
      () => controller.abort(),
      REQUEST_TIMEOUT_MS
    )

    try {
      const response = await fetch(`${CHAT_API_URL}/api/chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          message: userMessage,
          history,
        }),
        signal: controller.signal,
      })

      const data = (await response.json().catch(() => null)) as {
        reply?: string
        error?: string
      } | null

      if (!response.ok) {
        throw new GuideApiError(data?.error || 'Something went wrong.')
      }

      const reply = data?.reply

      if (typeof reply !== 'string' || !reply.trim()) {
        throw new GuideApiError('The guide returned an empty reply.')
      }

      setMessages((prev) => [...prev, { role: 'assistant', text: reply }])
    } catch (error) {
      console.error('Chat error:', error)

      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          isError: true,
          text: controller.signal.aborted
            ? TIMEOUT_MESSAGE
            : error instanceof GuideApiError
              ? error.message
              : CONNECTION_MESSAGE,
        },
      ])
    } finally {
      window.clearTimeout(timeoutId)
      setLoading(false)
    }
  }, [loading])

  const sendMessage = (event: FormEvent) => {
    event.preventDefault()
    void sendText(message)
  }

  // Keep the newest exchange visible without depending on outer page scroll.
  useEffect(() => {
    if (!isOpen) return
    const frame = requestAnimationFrame(() => {
      const list = listRef.current
      if (list) list.scrollTop = list.scrollHeight
    })
    return () => cancelAnimationFrame(frame)
  }, [messages, loading, isOpen])

  // Focus the field on open, and let Escape close the panel from anywhere.
  useEffect(() => {
    if (!isOpen) return
    const frame = requestAnimationFrame(() => inputRef.current?.focus())
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [isOpen])

  // Closing must hand focus back to the launcher so keyboard and screen-reader users
  // are returned to the exact control they opened.
  useEffect(() => {
    if (isOpen) {
      wasOpenRef.current = true
      return
    }
    if (wasOpenRef.current) {
      wasOpenRef.current = false
      launcherRef.current?.focus()
    }
  }, [isOpen])

  return (
    <div
      className={`pointer-events-none fixed inset-x-0 bottom-0 z-[120] flex flex-col items-end pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] pb-[max(5.25rem,calc(env(safe-area-inset-bottom)+5rem))] sm:pb-[max(4.75rem,calc(env(safe-area-inset-bottom)+4.5rem))] font-body transition-opacity duration-300 ${
        suppressed ? 'opacity-0' : 'opacity-100'
      }`}
    >
      {isOpen && (
        <section
          role="dialog"
          aria-label="MOKSHA GUIDE festival guide"
          className="pointer-events-auto moksha-guide-panel moksha-glass-panel mb-3 flex h-[min(600px,calc(100dvh-10rem))] sm:h-[min(600px,calc(100dvh-8.5rem))] w-full max-w-[380px] flex-col overflow-hidden rounded-[12px]"
        >
          <header className="flex items-center gap-3 border-b border-[#A98743]/22 bg-[#160F0A]/65 px-4 py-3.5">
            <span className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#A98743]/35 bg-[#A98743]/6">
              <GuideSigil className="h-[19px] w-[19px] text-[#F0D6A6]" />
            </span>

            <div className="min-w-0 flex-1">
              <p className="font-display text-[13px] tracking-[0.2em] text-[#FFF0D6]">
                MOKSHA GUIDE
              </p>
              <p className="mt-0.5 flex items-center gap-1.5 text-[10px] uppercase tracking-[0.16em] text-[#D8C5A5]/55">
                <span
                  aria-hidden="true"
                  className="inline-block h-1 w-1 rounded-full bg-[#E6A93C]"
                />
                Festival companion
              </p>
            </div>

            <button
              type="button"
              onClick={() => setIsOpen(false)}
              aria-label="Close MOKSHA GUIDE"
              className="inline-flex h-11 w-11 items-center justify-center rounded-full text-[#D8C5A5] transition-colors hover:bg-[#A98743]/12 hover:text-[#FFF0D6] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#E8C98D]/60"
            >
              <X size={16} />
            </button>
          </header>

          <div
            ref={listRef}
            data-lenis-prevent
            role="log"
            aria-live="polite"
            aria-label="Conversation with MOKSHA GUIDE"
            className="flex min-h-0 flex-1 flex-col gap-3.5 overflow-y-auto overscroll-contain px-4 py-4"
          >
            {messages.length === 0 && (
              <div className="flex flex-1 flex-col items-center justify-center px-2 text-center">
                <span className="mb-4 flex h-12 w-12 items-center justify-center rounded-full border border-[#A98743]/25">
                  <GuideSigil className="h-5 w-5 text-[#E8CA96]" />
                </span>

                <h2 className="font-display text-lg text-[#FFF0D6]">The festival, decoded.</h2>

                <p className="mt-2 max-w-[16rem] text-[13px] leading-relaxed text-[#D8C5A5]/65">
                  Arenas, guests, schedule, passes and the road to NIT Agartala.
                </p>

                <div className="mt-5 flex w-full flex-col gap-1.5">
                  {SUGGESTIONS.map((suggestion) => (
                    <button
                      key={suggestion}
                      type="button"
                      onClick={() => void sendText(suggestion)}
                      className="rounded-lg border border-[#A98743]/18 px-3 py-2 text-left text-[12px] text-[#D8C5A5]/80 transition-colors hover:border-[#A98743]/40 hover:bg-[#A98743]/8 hover:text-[#FFF0D6] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#E8C98D]/60"
                    >
                      {suggestion}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {messages.map((item, index) => (
              <div
                key={index}
                className={`max-w-[88%] rounded-xl px-3.5 py-2.5 text-[13px] leading-relaxed ${
                  item.role === 'user'
                    ? 'self-end rounded-br-sm bg-[#A98743]/24 border border-[#E8C98D]/25 text-[#FFF0D6]'
                    : 'self-start rounded-bl-sm border border-[#A98743]/22 bg-[#18110B]/74 text-[#E8CA96]'
                }`}
              >
                <ReactMarkdown
                  components={{
                    p: ({ children }) => <p className="mb-2 last:mb-0">{children}</p>,
                    strong: ({ children }) => (
                      <strong className="font-semibold text-[#FFF0D6]">{children}</strong>
                    ),
                    h2: ({ children }) => (
                      <h2 className="mb-2 mt-3 text-[15px] font-semibold tracking-wide text-[#FFF0D6]">
                        {children}
                      </h2>
                    ),
                    h3: ({ children }) => (
                      <h3 className="mb-1 mt-2 text-[13px] font-semibold text-[#E8C98D]">
                        {children}
                      </h3>
                    ),
                    a: ({ href, children }) => (
                      <a
                        href={href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[#E8C98D] underline decoration-[#A98743]/50 underline-offset-4 hover:text-[#FFF0D6]"
                      >
                        {children}
                      </a>
                    ),
                    ul: ({ children }) => (
                      <ul className="my-2 list-disc space-y-1 pl-5">{children}</ul>
                    ),
                    ol: ({ children }) => (
                      <ol className="my-2 list-decimal space-y-1 pl-5">{children}</ol>
                    ),
                    li: ({ children }) => <li>{children}</li>,
                  }}
                >
                  {item.text}
                </ReactMarkdown>
              </div>
            ))}

            {loading && (
              <div
                className="moksha-guide-typing self-start rounded-2xl rounded-bl-md border border-[#A98743]/18 bg-[#17100A] px-4 py-3 text-[#E8CA96]"
                role="status"
                aria-label="MOKSHA GUIDE is thinking"
              >
                <span aria-hidden="true" className="flex items-center gap-1">
                  <span className="h-1 w-1 rounded-full bg-current" />
                  <span className="h-1 w-1 rounded-full bg-current" />
                  <span className="h-1 w-1 rounded-full bg-current" />
                </span>
              </div>
            )}
          </div>

          <form
            onSubmit={sendMessage}
            className="flex items-center gap-2 border-t border-[#A98743]/22 bg-[#160F0A]/65 px-3 py-2.5"
          >
            <input
              ref={inputRef}
              value={message}
              onChange={(event) => setMessage(event.target.value)}
              placeholder="Ask MOKSHA GUIDE"
              aria-label="Your message to MOKSHA GUIDE"
              maxLength={1000}
              disabled={loading}
              className="min-w-0 flex-1 bg-transparent px-1.5 py-2.5 text-[13px] text-[#FFF0D6] outline-none placeholder:text-[#D8C5A5]/40 disabled:opacity-60"
            />

            <button
              type="submit"
              disabled={!message.trim() || loading}
              aria-label="Send message"
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#A98743] text-[#100B07] transition-all hover:bg-[#E8C98D] active:scale-95 disabled:cursor-not-allowed disabled:opacity-35"
            >
              <Send size={15} />
            </button>
          </form>
        </section>
      )}

      <div className={`${suppressed ? 'pointer-events-none' : 'pointer-events-auto'} relative flex items-center`}>
        {/* Label reveals beside the emblem only while it is hovered or focused. */}
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute right-full mr-3 hidden items-center whitespace-nowrap rounded-full border border-[#A98743]/25 bg-[#0C0906]/95 px-3.5 py-2 shadow-[0_10px_30px_rgba(0,0,0,0.5)] backdrop-blur-md transition-all duration-300 sm:flex ${
            labelVisible ? 'translate-x-0 opacity-100' : 'translate-x-1.5 opacity-0'
          }`}
        >
          <span className="font-display text-[11px] tracking-[0.22em] text-[#FFF0D6] uppercase">
            Moksha Guide
          </span>
          <span className="ml-2 h-1 w-1 rounded-full bg-[#E6A93C]" />
        </span>

        <button
          ref={launcherRef}
          type="button"
          onClick={() => setIsOpen((open) => !open)}
          onMouseEnter={() => setLabelVisible(true)}
          onMouseLeave={() => setLabelVisible(false)}
          onFocus={() => setLabelVisible(true)}
          onBlur={() => setLabelVisible(false)}
          aria-label={isOpen ? 'Close MOKSHA GUIDE' : 'Ask MOKSHA GUIDE'}
          aria-expanded={isOpen}
          className="group/launcher relative flex h-[56px] w-[56px] items-center justify-center rounded-full border border-[#A98743]/48 bg-[#16100A]/80 backdrop-blur-md text-[#E8C98D] shadow-[0_10px_34px_rgba(0,0,0,0.55)] transition-colors duration-300 hover:border-[#E8C98D]/75 hover:text-[#FFE9C6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E8C98D]/50 focus-visible:ring-offset-2 focus-visible:ring-offset-[#080604] active:scale-95"
        >
          <svg
            viewBox="0 0 120 120"
            className="moksha-guide-launcher-ring pointer-events-none absolute inset-[3px] text-[#A98743]/40 transition-colors duration-300 group-hover/launcher:text-[#E8C98D]/60"
            aria-hidden="true"
          >
            <circle
              cx="60"
              cy="60"
              r="56"
              fill="none"
              stroke="currentColor"
              strokeWidth="1"
              strokeDasharray="1 8"
            />
          </svg>

          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 rounded-full"
            style={{
              background:
                'radial-gradient(circle at 50% 55%, rgba(242, 163, 58, 0.16), transparent 68%)',
            }}
          />

          {isOpen ? (
            <X size={19} strokeWidth={1.7} />
          ) : (
            <GuideSigil className="moksha-sigil-breathe h-[26px] w-[26px]" />
          )}
        </button>
      </div>
    </div>
  )
}

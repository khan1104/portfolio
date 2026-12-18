import { useState, useRef, useEffect } from "react";
import {
  Bot,
  X,
  Send,
  Trash2,
  User,
  Sparkles,
  BriefcaseBusiness,
  Code2,
  GraduationCap,
  FolderGit2,
  ArrowUpRight,
} from "lucide-react";

const API_URL = "https://personal-assistnat.onrender.com";

const INITIAL_MESSAGE = {
  id: crypto.randomUUID(),
  text: "Hey there! 👋 I'm Khan's AI Companion. I can help you explore my background, projects, technical skills, education, and professional experience. What would you like to know?",
  sender: "bot",
};

const SUGGESTED_QUESTIONS = [
  {
    icon: User,
    title: "About me",
    question: "Tell me about yourself.",
  },
  {
    icon: FolderGit2,
    title: "Projects",
    question: "What are your most interesting projects?",
  },
  {
    icon: Code2,
    title: "Technical skills",
    question: "What are your technical skills and areas of expertise?",
  },
  {
    icon: BriefcaseBusiness,
    title: "Experience",
    question: "Tell me about your internship experience.",
  },
  {
    icon: GraduationCap,
    title: "Education",
    question: "Tell me about your educational background.",
  },
];

function RobotAssistant() {
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState([INITIAL_MESSAGE]);

  const sessionId = useRef(crypto.randomUUID());
  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);

  const [showTooltip, setShowTooltip] = useState(true);

  const isNewChat = messages.length === 1;
  const lastMessage = messages[messages.length - 1];
  const isWaitingForFirstToken =
    loading &&
    lastMessage?.sender === "bot" &&
    lastMessage?.streaming &&
    !lastMessage?.text;

  useEffect(() => {
    if (isOpen) {
      const timer = setTimeout(() => inputRef.current?.focus(), 150);
      return () => clearTimeout(timer);
    }
  }, [isOpen]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, loading]);

  useEffect(() => {
    if (!isOpen) return;
    const handleEscape = (event) => {
      if (event.key === "Escape") setIsOpen(false);
    };
    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, [isOpen]);

  // Supports both normal JSON responses and real streamed responses from FastAPI.
  // For streaming, the /chat endpoint should return text/plain or text/event-stream.
  const sendMessage = async (customQuestion) => {
    const question = (customQuestion ?? input).trim();
    if (!question || loading) return;

    const userMessageId = crypto.randomUUID();
    const botMessageId = crypto.randomUUID();

    setMessages((prev) => [
      ...prev,
      {
        id: userMessageId,
        text: question,
        sender: "user",
      },
      {
        id: botMessageId,
        text: "",
        sender: "bot",
        streaming: true,
      },
    ]);
    setInput("");
    setLoading(true);

    const appendToBotMessage = (chunk) => {
      if (!chunk) return;
      setMessages((prev) =>
        prev.map((message) =>
          message.id === botMessageId
            ? { ...message, text: message.text + chunk }
            : message
        )
      );
    };

    const extractStreamText = (rawData) => {
      const value = rawData.trim();
      if (!value || value === "[DONE]") return "";
      try {
        const parsed = JSON.parse(value);
        if (typeof parsed === "string") return parsed;
        return (
          parsed.token ??
          parsed.delta ??
          parsed.content ??
          parsed.text ??
          parsed.answer ??
          ""
        );
      } catch {
        return rawData;
      }
    };

    try {
      const response = await fetch(`${API_URL}/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question, session_id: sessionId.current }),
      });

      if (!response.ok) throw new Error(`Server returned ${response.status}`);

      const contentType = response.headers.get("content-type") || "";

      if (contentType.includes("application/json")) {
        const data = await response.json();
        const answer =
          data.answer || "I couldn't generate a response. Please try again.";
        setMessages((prev) =>
          prev.map((message) =>
            message.id === botMessageId
              ? { ...message, text: answer, streaming: false }
              : message
          )
        );
      } else if (response.body) {
        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        const isSSE = contentType.includes("text/event-stream");
        let buffer = "";

        const processSSELine = (line) => {
          if (!line.startsWith("data:")) return;
          const payload = line.slice(5).replace(/^ /, "");
          appendToBotMessage(extractStreamText(payload));
        };

        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });

          if (isSSE) {
            const lines = buffer.split(/\r?\n/);
            buffer = lines.pop() ?? "";
            lines.forEach(processSSELine);
          } else {
            appendToBotMessage(buffer);
            buffer = "";
          }
        }

        buffer += decoder.decode();
        if (isSSE) processSSELine(buffer);
        else appendToBotMessage(buffer);

        setMessages((prev) =>
          prev.map((message) =>
            message.id === botMessageId
              ? {
                  ...message,
                  text:
                    message.text ||
                    "I couldn't generate a response. Please try again.",
                  streaming: false,
                }
              : message
          )
        );
      } else {
        throw new Error("The server did not return a readable response.");
      }
    } catch (error) {
      console.error("Chat Error:", error);
      setMessages((prev) =>
        prev.map((message) =>
          message.id === botMessageId
            ? {
                ...message,
                text: message.text
                  ? `${message.text}\n\n(Connection interrupted. Please try again.)`
                  : "I couldn't connect right now. Please check your connection and try again.",
                error: true,
                streaming: false,
              }
            : message
        )
      );
    } finally {
      setLoading(false);
      inputRef.current?.focus();
    }
  };

  const clearChat = () => {
    if (loading) return;
    setMessages([INITIAL_MESSAGE]);
    setInput("");
    sessionId.current = crypto.randomUUID();
    inputRef.current?.focus();
  };

  return (
    <>
      {isOpen && (
        <div
          className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/55 p-0 backdrop-blur-sm sm:p-5"
          onClick={() => setIsOpen(false)}
          role="presentation"
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-label="Khan Irfan's AI portfolio assistant"
            onClick={(event) => event.stopPropagation()}
            className="flex h-[100dvh] w-full flex-col overflow-hidden bg-white shadow-2xl sm:h-[min(740px,calc(100dvh-40px))] sm:max-w-[760px] sm:rounded-2xl sm:border sm:border-neutral-200 dark:bg-[#242424] dark:sm:border-neutral-700/70"
          >
            {/* Header */}
            <header className="relative flex shrink-0 items-center justify-between border-b border-neutral-200 bg-white px-4 py-3.5 sm:px-6 dark:border-neutral-700/70 dark:bg-[#1e1e1e]">
              <div className="flex min-w-0 items-center gap-3">
                <div className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white shadow-sm shadow-blue-500/25">
                  <Bot size={21} strokeWidth={2} />
                  <span className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-white bg-emerald-400 dark:border-[#1e1e1e]" />
                </div>
                <div className="min-w-0">
                  <h2 className="truncate text-[15px] font-bold tracking-tight text-neutral-950 sm:text-base dark:text-white">
                    Khan's
                    <span className="ml-1.5 text-xs font-semibold text-neutral-500 dark:text-neutral-400">
                      AI Companion
                    </span>
                  </h2>
                  <p className="mt-0.5 flex items-center gap-1.5 text-xs font-medium text-neutral-600 dark:text-neutral-400">
                    <span className="h-2 w-2 rounded-full bg-emerald-500" />
                    Online
                  </p>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  onClick={clearChat}
                  disabled={loading || isNewChat}
                  title="Start a new chat"
                  aria-label="Start a new chat"
                  className="rounded-lg p-2 text-neutral-600 transition hover:bg-neutral-100 hover:text-neutral-950 disabled:cursor-not-allowed disabled:opacity-35 dark:text-neutral-400 dark:hover:bg-neutral-800 dark:hover:text-white"
                >
                  <Trash2 size={18} />
                </button>
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  title="Close assistant"
                  aria-label="Close assistant"
                  className="rounded-lg p-2 text-neutral-600 transition hover:bg-neutral-100 hover:text-neutral-950 dark:text-neutral-400 dark:hover:bg-neutral-800 dark:hover:text-white"
                >
                  <X size={20} />
                </button>
              </div>
            </header>

            {/* Conversation */}
            <main className="chat-scrollbar min-h-0 flex-1 overflow-y-auto bg-neutral-100 px-4 py-5 sm:px-7 sm:py-6 dark:bg-[#2b2b2b]">
              <div className="mx-auto flex w-full max-w-[680px] flex-col gap-5">
                {messages.map((message) => {
                  const isBot = message.sender === "bot";

                  if (isBot && message.streaming && !message.text) {
                    return null;
                  }

                  return (
                    <div
                      key={message.id}
                      className={`flex items-end gap-2.5 sm:gap-3 ${
                        isBot ? "justify-start" : "justify-end"
                      }`}
                    >
                      {isBot && (
                        <div className="mb-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-600 text-white shadow-sm shadow-blue-500/20">
                          <Bot size={17} />
                        </div>
                      )}

                      <div
                        className={`flex max-w-[88%] flex-col sm:max-w-[82%] ${
                          isBot ? "items-start" : "items-end"
                        }`}
                      >
                        <span className="mb-1 px-1 text-[11px] font-semibold text-neutral-600 dark:text-neutral-400">
                          {isBot ? "AI Companion" : "You"}
                        </span>
                        <div
                          className={`whitespace-pre-wrap break-words rounded-2xl px-4 py-3 text-[14.5px] font-medium leading-relaxed shadow-sm sm:px-5 sm:py-3.5 sm:text-[15px] ${
                            isBot
                              ? `rounded-bl-md border ${
                                  message.error
                                    ? "border-rose-300 bg-rose-50 font-semibold text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-200"
                                    : "border-neutral-300/80 bg-white text-neutral-900 dark:border-neutral-700/70 dark:bg-[#1e1e1e] dark:text-neutral-100"
                                }`
                              : "rounded-br-md bg-blue-600 font-medium text-white shadow-blue-500/20"
                          }`}
                        >
                          {message.text}
                          {message.streaming && (
                            <span className="ml-0.5 inline-block h-4 w-[2px] translate-y-0.5 animate-pulse rounded-full bg-blue-500" />
                          )}
                        </div>
                      </div>

                      {!isBot && (
                        <div className="mb-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-neutral-300 text-neutral-800 dark:bg-neutral-700 dark:text-neutral-200">
                          <User size={16} />
                        </div>
                      )}
                    </div>
                  );
                })}

                {isWaitingForFirstToken && (
                  <div className="flex items-end gap-2.5 sm:gap-3">
                    <div className="mb-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-600 text-white">
                      <Bot size={17} />
                    </div>
                    <div>
                      <span className="mb-1 block px-1 text-[11px] font-semibold text-neutral-600 dark:text-neutral-400">
                        AI Companion
                      </span>
                      <div className="flex items-center gap-1.5 rounded-2xl rounded-bl-md border border-neutral-300/80 bg-white px-5 py-4 shadow-sm dark:border-neutral-700/70 dark:bg-[#1e1e1e]">
                        <span className="h-2 w-2 animate-bounce rounded-full bg-blue-600 [animation-delay:-0.3s]" />
                        <span className="h-2 w-2 animate-bounce rounded-full bg-blue-600 [animation-delay:-0.15s]" />
                        <span className="h-2 w-2 animate-bounce rounded-full bg-blue-600" />
                      </div>
                    </div>
                  </div>
                )}
                <div ref={messagesEndRef} />
              </div>
            </main>

            {/* Composer */}
            <footer className="shrink-0 border-t border-neutral-200 bg-white px-3.5 pb-[max(14px,env(safe-area-inset-bottom))] pt-3 sm:px-6 sm:pt-4 dark:border-neutral-700/70 dark:bg-[#1e1e1e]">
              <div className="mx-auto max-w-[680px]">
                {isNewChat && (
                  <div className="mb-3">
                    <div className="mb-2 flex items-center justify-between gap-3 px-0.5">
                      <p className="flex items-center gap-1.5 text-xs font-bold text-neutral-800 dark:text-neutral-200">
                        <Sparkles
                          size={14}
                          className="text-blue-600 dark:text-blue-400"
                        />
                        Try asking
                      </p>
                      <span className="text-[11px] font-medium text-neutral-500 dark:text-neutral-400">
                        Quick questions
                      </span>
                    </div>
                    {/* Wraps cleanly on mobile so all questions stay visible; horizontal scroll on larger screens */}
                    <div className="suggestion-scroll flex flex-wrap gap-2 pb-1 sm:flex-nowrap sm:overflow-x-auto">
                      {SUGGESTED_QUESTIONS.map((item) => {
                        const Icon = item.icon;
                        return (
                          <button
                            key={item.title}
                            type="button"
                            onClick={() => sendMessage(item.question)}
                            disabled={loading}
                            className="group flex shrink-0 items-center gap-1.5 rounded-full border border-neutral-300 bg-neutral-50 px-3.5 py-2 text-left text-xs font-semibold text-neutral-800 transition hover:border-blue-500 hover:bg-blue-50 hover:text-blue-700 disabled:opacity-40 sm:gap-2 dark:border-neutral-700 dark:bg-[#2b2b2b] dark:text-neutral-200 dark:hover:border-blue-500/70 dark:hover:bg-blue-500/10 dark:hover:text-blue-400"
                          >
                            <Icon
                              size={14}
                              className="text-blue-600 transition group-hover:scale-110 dark:text-blue-400"
                            />
                            {item.title}
                            <ArrowUpRight
                              size={12}
                              className="hidden text-neutral-400 opacity-0 transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:opacity-100 sm:inline"
                            />
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                <form
                  onSubmit={(event) => {
                    event.preventDefault();
                    sendMessage();
                  }}
                  className="flex items-center gap-2 rounded-full border border-neutral-300 bg-neutral-50 p-1.5 pl-4 transition focus-within:border-blue-600 focus-within:bg-white focus-within:ring-4 focus-within:ring-blue-500/10 dark:border-neutral-700 dark:bg-[#2b2b2b] dark:focus-within:border-blue-500 dark:focus-within:bg-[#2b2b2b]"
                >
                  <input
                    ref={inputRef}
                    type="text"
                    value={input}
                    onChange={(event) => setInput(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" && !event.shiftKey) {
                        event.preventDefault();
                        sendMessage();
                      }
                    }}
                    placeholder="Ask me anything about Khan..."
                    disabled={loading}
                    aria-label="Your message"
                    className="min-w-0 flex-1 bg-transparent py-2 text-[14.5px] font-medium text-neutral-900 outline-none placeholder:text-neutral-500 disabled:opacity-50 sm:text-[15px] dark:text-neutral-100 dark:placeholder:text-neutral-400"
                  />
                  <button
                    type="submit"
                    disabled={loading || !input.trim()}
                    aria-label="Send message"
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-blue-600 text-white shadow-sm shadow-blue-500/25 transition hover:bg-blue-700 active:scale-95 disabled:cursor-not-allowed disabled:opacity-35"
                  >
                    <Send size={15} />
                  </button>
                </form>
              </div>
            </footer>
          </section>
        </div>
      )}

      {/* Floating launcher */}
      {!isOpen && (
        <div className="fixed bottom-5 right-5 z-[9998] flex flex-col items-end gap-3 sm:bottom-7 sm:right-7">
          {/* Eye-catching speech bubble */}
          {showTooltip && (
            <div className="tooltip-float relative max-w-[230px] rounded-2xl border border-blue-200/80 bg-white px-4 py-2.5 pr-7 shadow-[0_8px_28px_rgba(37,99,235,0.18)] dark:border-blue-500/30 dark:bg-[#1e1e1e]">
              <button
                type="button"
                onClick={() => setShowTooltip(false)}
                aria-label="Dismiss tip"
                className="absolute right-2 top-2 rounded-full p-0.5 text-neutral-400 transition hover:bg-neutral-100 hover:text-neutral-700 dark:hover:bg-neutral-800 dark:hover:text-neutral-200"
              >
                <X size={12} />
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowTooltip(false);
                  setIsOpen(true);
                }}
                className="flex items-start gap-2 text-left"
              >
                <Sparkles
                  size={15}
                  className="mt-0.5 shrink-0 text-blue-600 dark:text-blue-400"
                />
                <span className="text-[12.5px] font-semibold leading-snug text-neutral-800 dark:text-neutral-100">
                  Chat with my{" "}
                  <span className="text-blue-600 dark:text-blue-400">
                    AI Companion
                  </span>{" "}
                  to know more about me!
                </span>
              </button>

              {/* Pointer arrow pointing down at the bot */}
              <span className="absolute -bottom-1.5 right-6 h-3 w-3 rotate-45 border-b border-r border-blue-200/80 bg-white dark:border-blue-500/30 dark:bg-[#1e1e1e]" />
            </div>
          )}

          <button
            type="button"
            onClick={() => {
              setShowTooltip(false);
              setIsOpen(true);
            }}
            aria-label="Open AI assistant"
            className="group relative flex h-[56px] w-[56px] items-center justify-center rounded-full bg-blue-600 text-white shadow-[0_8px_24px_rgba(37,99,235,0.4)] transition duration-300 hover:scale-105 hover:bg-blue-700 active:scale-95 sm:h-[60px] sm:w-[60px]"
          >
            <span className="absolute inset-0 animate-ping rounded-full bg-blue-500 opacity-20" />
            <Bot
              size={27}
              className="relative z-10 transition-transform group-hover:rotate-6"
            />
            <span className="absolute right-0.5 top-0.5 z-20 h-3.5 w-3.5 rounded-full border-2 border-white bg-emerald-400 dark:border-[#242424]" />
          </button>
        </div>
      )}

      <style>{`
        .suggestion-scroll, .chat-scrollbar {
          scrollbar-width: none;
          -ms-overflow-style: none;
          overscroll-behavior: contain;
        }
        .suggestion-scroll::-webkit-scrollbar,
        .chat-scrollbar::-webkit-scrollbar { display: none; width: 0; height: 0; }
        @media (prefers-reduced-motion: reduce) {
          .suggestion-scroll, .chat-scrollbar,
          .suggestion-scroll *, .chat-scrollbar * { scroll-behavior: auto !important; }
        }
      `}</style>
    </>
  );
}

export default RobotAssistant;
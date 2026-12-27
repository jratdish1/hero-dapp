/** Ask about HERO. Answers come from an AI model on our server, and it can be wrong. */
import { useState, useRef, useEffect } from "react";
import { Streamdown } from "streamdown";
import { useNetwork } from "@/contexts/NetworkContext";
import { trpc } from "@/lib/trpc";
import { disableMermaidDiagrams } from "@/lib/csp-safe-markdown";
import { sanitizeString } from "@/lib/validation";
import { Out } from "@/mission/ui";

interface ChatMessage {
  role: "user" | "assistant";
  content: string;
  timestamp: Date;
}

const QUESTIONS = [
  "How do I check that a token contract is the real HERO?",
  "What are the warning signs of a scam token on PulseChain?",
  "Explain a liquidity pool like I’ve never used one.",
  "What’s the difference between HERO on PulseChain and HERO on Base?",
];

const MAX_INPUT_LENGTH = 2000;

export default function AiAssistant() {
  const { chain } = useNetwork();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const aiChat = trpc.ai.chat.useMutation();

  useEffect(() => {
    if (messages.length > 0) messagesEndRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [messages]);

  const sendMessage = async (content: string) => {
    if (!content.trim() || content.length > MAX_INPUT_LENGTH || isLoading) return;

    const userMsg: ChatMessage = {
      role: "user",
      content: content.trim(),
      timestamp: new Date(),
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setIsLoading(true);

    try {
      const response = await aiChat.mutateAsync({
        message: content.trim(),
        chainContext: chain.name,
        history: messages.slice(-10).map((m) => ({
          role: m.role,
          content: m.content,
        })),
      });

      const assistantMsg: ChatMessage = {
        role: "assistant",
        content: response.reply,
        timestamp: new Date(),
      };
      setMessages((prev) => [...prev, assistantMsg]);
    } catch (err) {
      const errorMsg: ChatMessage = {
        role: "assistant",
        content:
          "The assistant didn’t answer. Your message is above, so you can send it again in a minute.",
        timestamp: new Date(),
      };
      setMessages((prev) => [...prev, errorMsg]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage(input);
    }
  };

  const clearChat = () => {
    setMessages([]);
  };

  return (
    <div className="mcp">
      <header>
        <div>
          <h1>Ask about HERO</h1>
          <p>Plain answers on HERO, pools and staying safe. An AI writes them, so check anything that costs you money.</p>
        </div>
        {messages.length > 0 && <button type="button" className="act ghost" onClick={clearChat}>Start over</button>}
      </header>
      <section className="pane key">
        {messages.length === 0 ? (
          <div className="pb-6">
            <h2 className="pb-4">Start with one of these</h2>
            <ul className="rows">
              {QUESTIONS.map((q) => <li key={q}><span>{q}</span><button type="button" className="act ghost" onClick={() => sendMessage(q)} aria-label={`Ask: ${q}`}>Ask</button></li>)}
            </ul>
          </div>
        ) : (
          <div className="talk" role="log" aria-label="Conversation">
            {messages.map((msg, i) => (
              <div key={i} data-who={msg.role === "user" ? "you" : "ai"}>
                {msg.role === "assistant" ? (
                  <div className="prose prose-invert max-w-none"><Streamdown>{disableMermaidDiagrams(sanitizeString(msg.content))}</Streamdown></div>
                ) : <p>{msg.content}</p>}
                <small>{msg.role === "user" ? "You" : "AI"}, {msg.timestamp.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}</small>
              </div>
            ))}
            {isLoading && <div data-who="ai" role="status"><p className="dim">Thinking…</p></div>}
            <div ref={messagesEndRef} className="!p-0" />
          </div>
        )}
        <form className="form border-t border-[var(--hair)] pt-4" onSubmit={(e) => { e.preventDefault(); void sendMessage(input); }}>
          <div>
            <label htmlFor="ask">Your question about {chain.name} or HERO</label>
            <textarea id="ask" className="text-in !min-h-[84px]" rows={2} maxLength={MAX_INPUT_LENGTH} value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={handleKeyDown} />
          </div>
          <button type="submit" className="act" disabled={!input.trim() || isLoading}>{isLoading ? "Waiting for the answer…" : "Ask"}</button>
        </form>
        <p className="hint pt-4">Never type your seed phrase or password here. This isn’t financial advice. Want a person? <Out href="https://t.me/VetsInCrypto/1">Ask on Telegram</Out></p>
      </section>
    </div>
  );
}

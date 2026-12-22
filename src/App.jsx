import { useEffect, useRef, useState } from "react";
import { sendAssistantMessage } from "./assistantApi.js";

const starters = [
  "How do I find a club that fits me?",
  "What should I know before joining a club?",
  "Help me find an event to attend",
];

function actionLabel(action) {
  switch (action?.type) {
    case "navigate":
      return action.destination === "clubs"
        ? "Explore clubs"
        : action.destination === "events"
          ? "Explore events"
          : null;
    case "find":
      return ["clubs", "events"].includes(action.entity) &&
        typeof action.query === "string"
        ? `Find ${action.entity}: ${action.query}`
        : null;
    case "join_club":
      return typeof action.clubName === "string" ? `Join ${action.clubName}` : null;
    case "register_event":
      return typeof action.eventName === "string"
        ? `Register for ${action.eventName}`
        : null;
    default:
      return null;
  }
}

function actionUnavailableMessage(action) {
  switch (action?.type) {
    case "navigate":
      return "Club and event pages are not connected yet.";
    case "find":
      return "Club and event search is not connected yet.";
    case "join_club":
      return "Club membership is not connected yet. Nothing was changed.";
    case "register_event":
      return "Event registration is not connected yet. Nothing was changed.";
    default:
      return "That action is not available.";
  }
}

function ChatMessage({ message, onAction }) {
  const isAssistant = message.role === "assistant";
  const actions = (message.actions ?? [])
    .map((action) => ({ action, label: actionLabel(action) }))
    .filter(({ label }) => label);

  return (
    <article className={`chat-message ${isAssistant ? "chat-message-assistant" : "chat-message-user"}`}>
      {isAssistant && <div className="assistant-avatar" aria-hidden="true">L</div>}
      <div className="message-content">
        <div className="message-author">{isAssistant ? "Lea" : "You"}</div>
        <div className="message-bubble">{message.content}</div>
        {actions.length > 0 && (
          <div className="message-actions" aria-label="Suggested actions">
            {actions.map(({ action, label }, index) => (
              <button
                className="action-button"
                key={`${action.type}-${index}`}
                onClick={() => onAction(action)}
                type="button"
              >
                {label}
                <span aria-hidden="true">↗</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </article>
  );
}

function App() {
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [actionNotice, setActionNotice] = useState("");
  const conversationEndRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    conversationEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isLoading]);

  async function submitMessage(text) {
    const content = text.trim();
    if (!content || isLoading) return;

    const nextMessages = [...messages, { role: "user", content }];
    setMessages(nextMessages);
    setDraft("");
    setError("");
    setActionNotice("");
    setIsLoading(true);

    try {
      const answer = await sendAssistantMessage(nextMessages.slice(-20));
      setMessages((current) => [
        ...current,
        {
          role: "assistant",
          content: answer.assistantText,
          actions: answer.actions,
        },
      ]);
    } catch (requestError) {
      setError(requestError.message || "Lea could not respond. Please try again.");
    } finally {
      setIsLoading(false);
      inputRef.current?.focus();
    }
  }

  function handleSubmit(event) {
    event.preventDefault();
    void submitMessage(draft);
  }

  return (
    <main className="app-shell">
      <aside className="sidebar" aria-label="ClubHub">
        <a className="brand" href="/" aria-label="ClubHub home">
          <span className="brand-mark" aria-hidden="true">c</span>
          <span>clubhub</span>
        </a>
        <div className="sidebar-divider" />
        <div className="sidebar-label">YOUR CAMPUS</div>
        <div className="sidebar-item sidebar-item-active">
          <span className="sidebar-icon" aria-hidden="true">✦</span>
          <span>Ask Lea</span>
        </div>
        <div className="sidebar-note">
          <span className="note-icon" aria-hidden="true">✳</span>
          <p>Your guide to finding your people and making campus yours.</p>
        </div>
        <div className="sidebar-footer">
          <span className="status-dot" aria-hidden="true" />
          Here to help
        </div>
      </aside>

      <section className="chat-panel" aria-label="Chat with Lea">
        <header className="chat-header">
          <div className="header-person">
            <div className="assistant-avatar assistant-avatar-large" aria-hidden="true">L</div>
            <div>
              <h1>Lea</h1>
              <p><span className="status-dot" aria-hidden="true" /> Your ClubHub guide</p>
            </div>
          </div>
          <div className="header-tag"><span aria-hidden="true">✦</span> STUDENT ASSISTANT</div>
        </header>

        <div className="conversation-scroll">
          <div className={`conversation ${messages.length === 0 ? "conversation-empty" : ""}`}>
            {messages.length === 0 ? (
              <div className="welcome">
                <div className="welcome-sparkle" aria-hidden="true">✳</div>
                <p className="eyebrow">YOUR CAMPUS, YOUR COMMUNITY</p>
                <h2>Find your people.<br /><span>Start with a question.</span></h2>
                <p className="welcome-description">
                  I&apos;m Lea, here to help you discover clubs, events, and everything
                  that makes campus feel like yours.
                </p>
                <div className="starter-grid" aria-label="Try asking">
                  {starters.map((starter) => (
                    <button
                      className="starter-button"
                      key={starter}
                      onClick={() => void submitMessage(starter)}
                      type="button"
                    >
                      <span>{starter}</span>
                      <span aria-hidden="true">↗</span>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="message-list" aria-live="polite" aria-relevant="additions">
                {messages.map((message, index) => (
                  <ChatMessage
                    key={`${message.role}-${index}`}
                    message={message}
                    onAction={(action) => setActionNotice(actionUnavailableMessage(action))}
                  />
                ))}
                {isLoading && (
                  <div className="chat-message chat-message-assistant" role="status">
                    <div className="assistant-avatar" aria-hidden="true">L</div>
                    <div className="message-content">
                      <div className="message-author">Lea is thinking</div>
                      <div className="typing-indicator" aria-label="Loading response">
                        <span /><span /><span />
                      </div>
                    </div>
                  </div>
                )}
                <div ref={conversationEndRef} />
              </div>
            )}
          </div>
        </div>

        <div className="composer-area">
          {error && (
            <div className="notice notice-error" role="alert">
              <span>{error}</span>
              <button onClick={() => setError("")} type="button" aria-label="Dismiss error">×</button>
            </div>
          )}
          {actionNotice && (
            <div className="notice notice-info" role="status">
              <span>{actionNotice}</span>
              <button onClick={() => setActionNotice("")} type="button" aria-label="Dismiss notice">×</button>
            </div>
          )}
          <form className="composer" onSubmit={handleSubmit}>
            <label className="visually-hidden" htmlFor="chat-input">Message Lea</label>
            <textarea
              id="chat-input"
              ref={inputRef}
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey) {
                  event.preventDefault();
                  void submitMessage(draft);
                }
              }}
              maxLength={4000}
              placeholder="Ask Lea anything about campus life..."
              rows={1}
              disabled={isLoading}
            />
            <button
              className="send-button"
              type="submit"
              aria-label="Send message"
              disabled={!draft.trim() || isLoading}
            >
              <span aria-hidden="true">↑</span>
            </button>
          </form>
          <p className="composer-hint">Lea can make mistakes. Don&apos;t share sensitive information.</p>
        </div>
      </section>
    </main>
  );
}

export default App;

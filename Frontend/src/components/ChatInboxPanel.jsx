import { useCallback, useEffect, useRef, useState } from "react";
import { MessageSquare, RefreshCw, Send } from "lucide-react";
import { useLang } from "../context/LanguageContext";
import { unwrapList } from "../services/apiClient";
import { chatApi } from "../services/endpoints";
import { fmtDateTime } from "../utils/format";

/**
 * Lightweight Customer <-> Seller direct chat inbox.
 * Uses smart REST polling (6s while thread open & tab visible) — zero WebSocket infra required.
 */
export default function ChatInboxPanel({ initialThreadId = "", role = "customer", onNotify }) {
  const { lang, fmtDigits } = useLang();
  const isBn = lang === "bn";
  const tr = (bn, en) => (isBn ? bn : en);

  const [threads, setThreads] = useState([]);
  const [activeId, setActiveId] = useState(initialThreadId || "");
  const [messages, setMessages] = useState([]);
  const [activeThread, setActiveThread] = useState(null);
  const [draft, setDraft] = useState("");
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const endRef = useRef(null);

  const loadThreads = useCallback(async () => {
    try {
      const res = await chatApi.listThreads();
      const list = unwrapList(res);
      setThreads(list);
      if (!activeId && initialThreadId) {
        setActiveId(initialThreadId);
      } else if (!activeId && list.length > 0) {
        setActiveId(list[0].id);
      }
    } catch {
      // silent background refresh
    }
  }, [activeId, initialThreadId]);

  const loadMessages = useCallback(async (tid, silent = false) => {
    if (!tid) return;
    if (!silent) setLoading(true);
    try {
      const res = await chatApi.getMessages(tid);
      setActiveThread(res?.thread || null);
      setMessages(unwrapList(res));
    } catch {
      if (!silent) setMessages([]);
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadThreads();
  }, [loadThreads]);

  useEffect(() => {
    if (initialThreadId) setActiveId(initialThreadId);
  }, [initialThreadId]);

  useEffect(() => {
    if (!activeId) return;
    loadMessages(activeId, false);
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") {
        loadMessages(activeId, true);
      }
    }, 6000);
    return () => clearInterval(timer);
  }, [activeId, loadMessages]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [messages.length]);

  const handleSend = async (e) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text || !activeId) return;
    setSending(true);
    try {
      const sent = await chatApi.sendMessage(activeId, text);
      setMessages((prev) => [...prev, sent]);
      setDraft("");
      loadThreads();
    } catch (err) {
      onNotify?.(err.message, "error");
    } finally {
      setSending(false);
    }
  };

  const partnerName = (th) => (role === "seller" ? th.customer_name : th.shop_name);

  if (threads.length === 0) {
    return (
      <div className="empty-state" style={{ padding: "36px 20px" }}>
        <MessageSquare size={36} color="#94a3b8" style={{ marginBottom: 10 }} />
        <h3>{tr("এখনো কোনো কথোপকথন নেই", "No conversations yet")}</h3>
        <p style={{ maxWidth: 420, margin: "6px auto 0" }}>
          {role === "seller"
            ? tr(
                "কোনো ক্রেতা আপনার পণ্য বা অর্ডার সম্পর্কে প্রশ্ন করলে এখানে দেখাবে।",
                "Customer messages about your products or orders will appear here."
              )
            : tr(
                "যেকোনো পণ্যের বিস্তারিত পেজ বা অর্ডার থেকে 'বিক্রেতার সাথে চ্যাট' বাটনে ক্লিক করে সরাসরি প্রশ্ন করুন।",
                "Open any product page or order and click 'Chat with Seller' to start a conversation."
              )}
        </p>
      </div>
    );
  }

  return (
    <div
      className="chat-shell"
      style={{
        display: "grid",
        gridTemplateColumns: "minmax(220px, 280px) 1fr",
        gap: 14,
        minHeight: 420,
      }}
    >
      {/* Left Thread List */}
      <div
        style={{
          border: "1px solid #e2e8f0",
          borderRadius: 12,
          overflow: "hidden",
          background: "#fff",
          display: "flex",
          flexDirection: "column",
        }}
      >
        <div
          style={{
            padding: "10px 12px",
            background: "#f8fafc",
            borderBottom: "1px solid #e2e8f0",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <strong style={{ fontSize: "0.9rem" }}>
            {tr("চ্যাট তালিকা", "Chats")} ({fmtDigits(threads.length)})
          </strong>
          <button
            type="button"
            className="btn-ghost"
            style={{ padding: 4, minHeight: "auto" }}
            onClick={() => {
              loadThreads();
              if (activeId) loadMessages(activeId, true);
            }}
            aria-label={tr("রিফ্রেশ", "Refresh")}
          >
            <RefreshCw size={14} />
          </button>
        </div>
        <div style={{ overflowY: "auto", maxHeight: 460 }}>
          {threads.map((th) => {
            const active = th.id === activeId;
            return (
              <button
                key={th.id}
                type="button"
                onClick={() => setActiveId(th.id)}
                style={{
                  width: "100%",
                  textAlign: "left",
                  padding: "11px 12px",
                  border: "none",
                  borderBottom: "1px solid #f1f5f9",
                  background: active ? "#f0fdfa" : "#fff",
                  borderLeft: active ? "3px solid #0f766e" : "3px solid transparent",
                  cursor: "pointer",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", gap: 6, alignItems: "center" }}>
                  <strong style={{ fontSize: "0.86rem", color: "#0f172a" }}>{partnerName(th)}</strong>
                  {th.unread_count > 0 && (
                    <span
                      style={{
                        background: "#dc2626",
                        color: "#fff",
                        borderRadius: 999,
                        padding: "1px 7px",
                        fontSize: "0.68rem",
                        fontWeight: 700,
                      }}
                    >
                      {fmtDigits(th.unread_count)}
                    </span>
                  )}
                </div>
                {(th.product_title || th.order_number) && (
                  <div style={{ fontSize: "0.73rem", color: "#0f766e", marginTop: 2, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                    {th.product_title || th.order_number}
                  </div>
                )}
                {th.last_message?.body && (
                  <div style={{ fontSize: "0.76rem", color: "#64748b", marginTop: 3, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                    {th.last_message.body}
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Right Active Conversation */}
      <div
        style={{
          border: "1px solid #e2e8f0",
          borderRadius: 12,
          background: "#fff",
          display: "flex",
          flexDirection: "column",
          overflow: "hidden",
        }}
      >
        <div
          style={{
            padding: "10px 14px",
            background: "#f8fafc",
            borderBottom: "1px solid #e2e8f0",
          }}
        >
          <strong style={{ fontSize: "0.94rem", color: "#0f172a" }}>
            {activeThread ? partnerName(activeThread) : tr("কথোপকথন নির্বাচন করুন", "Select a conversation")}
          </strong>
          {activeThread?.product_title && (
            <div style={{ fontSize: "0.76rem", color: "#475569" }}>
              {tr("পণ্য:", "Product:")} {activeThread.product_title}
            </div>
          )}
          {activeThread?.order_number && (
            <div style={{ fontSize: "0.76rem", color: "#475569" }}>
              {tr("অর্ডার:", "Order:")} {activeThread.order_number}
            </div>
          )}
        </div>

        <div
          style={{
            flex: 1,
            padding: 14,
            overflowY: "auto",
            maxHeight: 360,
            minHeight: 260,
            background: "#f8fafc",
            display: "flex",
            flexDirection: "column",
            gap: 8,
          }}
        >
          {loading && messages.length === 0 ? (
            <div className="muted" style={{ textAlign: "center", padding: 24 }}>
              {tr("মেসেজ লোড হচ্ছে...", "Loading messages...")}
            </div>
          ) : messages.length === 0 ? (
            <div className="muted" style={{ textAlign: "center", padding: 24, fontSize: "0.86rem" }}>
              {tr("প্রথম মেসেজটি পাঠান।", "Send the first message to start chatting.")}
            </div>
          ) : (
            messages.map((m) => (
              <div
                key={m.id}
                style={{
                  alignSelf: m.is_mine ? "flex-end" : "flex-start",
                  maxWidth: "78%",
                  background: m.is_mine ? "#0f766e" : "#ffffff",
                  color: m.is_mine ? "#ffffff" : "#0f172a",
                  border: m.is_mine ? "none" : "1px solid #e2e8f0",
                  borderRadius: 12,
                  padding: "8px 12px",
                  boxShadow: "0 1px 2px rgba(15,23,42,0.05)",
                }}
              >
                <div style={{ fontSize: "0.86rem", lineHeight: 1.4, whiteSpace: "pre-wrap", wordBreak: "break-word" }}>
                  {m.body}
                </div>
                <div
                  style={{
                    fontSize: "0.66rem",
                    marginTop: 4,
                    opacity: 0.78,
                    textAlign: m.is_mine ? "right" : "left",
                  }}
                >
                  {fmtDateTime(m.created_at, lang)}
                </div>
              </div>
            ))
          )}
          <div ref={endRef} />
        </div>

        <form
          onSubmit={handleSend}
          style={{
            display: "flex",
            gap: 8,
            padding: 10,
            borderTop: "1px solid #e2e8f0",
            background: "#fff",
          }}
        >
          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={tr("মেসেজ লিখুন...", "Type a message...")}
            disabled={!activeId || sending}
            style={{ flex: 1, minWidth: 0 }}
          />
          <button
            type="submit"
            className="btn-primary"
            disabled={!activeId || sending || !draft.trim()}
            style={{ display: "inline-flex", alignItems: "center", gap: 6 }}
          >
            <Send size={15} />
            <span>{sending ? tr("পাঠানো হচ্ছে...", "Sending...") : tr("পাঠান", "Send")}</span>
          </button>
        </form>
      </div>
    </div>
  );
}

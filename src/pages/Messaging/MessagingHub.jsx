import React, { useState, useEffect, useRef, useCallback } from "react";
import { useUser } from "@clerk/clerk-react";
import { io } from "socket.io-client";
import {
  FaArrowLeft,
  FaCheck,
  FaCheckDouble,
  FaClock,
  FaFaceSmile,
  FaMagnifyingGlass,
  FaPaperclip,
  FaPaperPlane,
  FaPen,
  FaPlus,
  FaReply,
  FaStar,
  FaThumbtack,
  FaTrash,
  FaXmark,
} from "react-icons/fa6";
import RolePortalLayout from "../../components/clinical/RolePortalLayout";
import { API_BASE_URL, apiFetch, getAuthToken } from "../../utils/apiConfig";
import "./MessagingHub.css";

const QUICK_EMOJIS = ["👍", "❤️", "✅", "🙏", "🩺", "🚑"];

export default function MessagingHub() {
  const { user } = useUser();
  const userId = user?.id || localStorage.getItem("clerkId") || "";
  const userName = user?.fullName || localStorage.getItem("userFullName") || "HemoCare User";
  const userRole = String(user?.unsafeMetadata?.role || localStorage.getItem("userRole") || "patient").toLowerCase();

  const [conversations, setConversations] = useState([]);
  const [selectedConv, setSelectedConv] = useState(null);
  const [messages, setMessages] = useState([]);
  const [convSearch, setConvSearch] = useState("");
  const [msgSearch, setMsgSearch] = useState("");
  const [filterType, setFilterType] = useState("all");
  const [text, setText] = useState("");
  const [replyTo, setReplyTo] = useState(null);
  const [editingMsg, setEditingMsg] = useState(null);
  const [showEmojis, setShowEmojis] = useState(false);
  const [pendingAttachment, setPendingAttachment] = useState(null);
  const [typingUser, setTypingUser] = useState("");
  const [onlineMap, setOnlineMap] = useState({});
  const [showNewChat, setShowNewChat] = useState(false);
  const [newChatForm, setNewChatForm] = useState({ title: "", type: "direct", recipientRole: "hospital_staff", requestId: "" });
  const [loadingMsgs, setLoadingMsgs] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const socketRef = useRef(null);
  const bottomRef = useRef(null);
  const fileInputRef = useRef(null);
  const typingTimerRef = useRef(null);

  const loadConversations = useCallback(async () => {
    try {
      const res = await apiFetch(`/api/messages/conversations?userId=${encodeURIComponent(userId)}&role=${encodeURIComponent(userRole)}`);
      if (res && res.ok) {
        const data = await res.json();
        const list = data.conversations || [];
        setConversations(list);
      }
    } catch (_) {}
  }, [userId, userRole]);

  const loadMessages = useCallback(async (threadId, search = "") => {
    if (!threadId) return;
    setLoadingMsgs(true);
    try {
      const res = await apiFetch(`/api/messages/request/${encodeURIComponent(threadId)}?q=${encodeURIComponent(search)}`);
      if (res && res.ok) {
        const data = await res.json();
        setMessages(data.messages || []);
      }
    } catch (_) {
    } finally {
      setLoadingMsgs(false);
    }
  }, []);

  useEffect(() => {
    if (!userId) return;
    loadConversations();

    const sock = io(API_BASE_URL, {
      transports: ["websocket", "polling"],
      auth: async (cb) => {
        const token = await getAuthToken();
        cb(token ? { token } : {});
      },
    });
    socketRef.current = sock;

    sock.on("connect", () => {
      sock.emit("join-user-room", userId);
      if (userRole) sock.emit("join-role-room", userRole);
    });

    sock.on("presence:update", ({ userId: uid, online }) => {
      setOnlineMap((prev) => ({ ...prev, [uid]: online }));
    });

    sock.on("new-message", (incoming) => {
      loadConversations();
      setMessages((prev) => {
        if (!selectedConv || incoming.requestId !== (selectedConv.requestId || selectedConv.conversationKey)) {
          return prev;
        }
        if (prev.some((m) => m._id === incoming._id)) return prev;
        return [...prev, incoming];
      });
    });

    sock.on("message:updated", (updated) => {
      setMessages((prev) => prev.map((m) => (m._id === updated._id ? updated : m)));
    });

    sock.on("message:deleted", ({ messageId, scope }) => {
      if (scope === "everyone") {
        setMessages((prev) =>
          prev.map((m) => (m._id === messageId ? { ...m, deletedForEveryone: true, message: "This message was deleted" } : m))
        );
      } else {
        setMessages((prev) => prev.filter((m) => m._id !== messageId));
      }
    });

    sock.on("message:status", ({ messageId, deliveryStatus }) => {
      setMessages((prev) => prev.map((m) => (m._id === messageId ? { ...m, deliveryStatus, read: deliveryStatus === "read" } : m)));
    });

    sock.on("typing:update", ({ requestId, userId: tid, userName: tName, isTyping }) => {
      if (tid === userId) return;
      setTypingUser(isTyping && selectedConv && requestId === (selectedConv.requestId || selectedConv.conversationKey) ? `${tName || "Participant"} is typing...` : "");
    });

    return () => {
      sock.disconnect();
    };
  }, [userId, userRole, loadConversations, selectedConv]);

  useEffect(() => {
    const activeThreadId = selectedConv?.requestId || selectedConv?.conversationKey;
    if (!activeThreadId) return;
    loadMessages(activeThreadId, msgSearch);
    if (socketRef.current) {
      socketRef.current.emit("join-conversation", activeThreadId);
    }
    return () => {
      if (socketRef.current) socketRef.current.emit("leave-conversation", activeThreadId);
    };
  }, [selectedConv, msgSearch, loadMessages]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  const handleTyping = (val) => {
    setText(val);
    const activeThreadId = selectedConv?.requestId || selectedConv?.conversationKey;
    if (!socketRef.current || !activeThreadId) return;
    socketRef.current.emit("typing:start", { requestId: activeThreadId, userName });
    if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
    typingTimerRef.current = setTimeout(() => {
      socketRef.current?.emit("typing:stop", { requestId: activeThreadId });
    }, 1500);
  };

  const handleAttachmentSelect = (e) => {
    setErrorMsg("");
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setErrorMsg("Attachments must be 5 MB or smaller.");
      return;
    }
    const allowed = ["application/pdf", "image/png", "image/jpeg", "image/webp", "text/plain", "audio/mpeg", "audio/webm"];
    if (file.type && !allowed.includes(file.type)) {
      setErrorMsg("Allowed attachments: PDF, PNG, JPG, WEBP, TXT, MP3, or WEBM.");
      return;
    }
    setPendingAttachment({
      fileName: file.name,
      fileType: file.type || "application/octet-stream",
      fileSize: file.size,
      fileUrl: "",
    });
  };

  const handleSend = async (e) => {
    e.preventDefault();
    setErrorMsg("");
    const activeThreadId = selectedConv?.requestId || selectedConv?.conversationKey;
    if (!activeThreadId) return;

    if (editingMsg) {
      if (!text.trim()) return;
      const res = await apiFetch(`/api/messages/${editingMsg._id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: text.trim() }),
      });
      if (res.ok) {
        const data = await res.json();
        setMessages((prev) => prev.map((m) => (m._id === editingMsg._id ? data.data : m)));
        setEditingMsg(null);
        setText("");
      }
      return;
    }

    if (!text.trim() && !pendingAttachment) return;

    const otherParticipant = (selectedConv?.participants || []).find((p) => p.userId !== userId) || {};
    const payload = {
      requestId: activeThreadId,
      requestNumber: selectedConv?.requestNumber || activeThreadId,
      senderUserId: userId,
      senderRole: userRole,
      senderName: userName,
      recipientUserId: otherParticipant.userId || "",
      recipientRole: otherParticipant.role || "hospital_staff",
      recipientName: otherParticipant.name || "Care Coordinator",
      message: text.trim(),
      attachments: pendingAttachment ? [pendingAttachment] : [],
      replyTo: replyTo ? { messageId: replyTo._id, senderName: replyTo.senderName, excerpt: replyTo.message?.slice(0, 80) } : null,
    };

    try {
      const res = await apiFetch("/api/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.message || "Unable to send message.");
        return;
      }
      setMessages((prev) => (prev.some((m) => m._id === data.data._id) ? prev : [...prev, data.data]));
      setText("");
      setReplyTo(null);
      setPendingAttachment(null);
      loadConversations();
    } catch (_) {
      setErrorMsg("Network error sending message.");
    }
  };

  const handleReact = async (messageId, emoji) => {
    const res = await apiFetch(`/api/messages/${messageId}/react`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ emoji }),
    });
    if (res.ok) {
      const data = await res.json();
      setMessages((prev) => prev.map((m) => (m._id === messageId ? data.data : m)));
    }
  };

  const handleDelete = async (messageId, scope) => {
    const res = await apiFetch(`/api/messages/${messageId}?scope=${scope}`, { method: "DELETE" });
    if (res.ok) {
      if (scope === "everyone") {
        setMessages((prev) => prev.map((m) => (m._id === messageId ? { ...m, deletedForEveryone: true, message: "This message was deleted" } : m)));
      } else {
        setMessages((prev) => prev.filter((m) => m._id !== messageId));
      }
    }
  };

  const handleToggleStar = async (messageId) => {
    const res = await apiFetch(`/api/messages/${messageId}/star`, { method: "POST" });
    if (res.ok) {
      const data = await res.json();
      setMessages((prev) => prev.map((m) => (m._id === messageId ? data.data : m)));
    }
  };

  const handleTogglePin = async (messageId) => {
    const res = await apiFetch(`/api/messages/${messageId}/pin`, { method: "POST" });
    if (res.ok) {
      const data = await res.json();
      setMessages((prev) => prev.map((m) => (m._id === messageId ? data.data : m)));
    }
  };

  const handleCreateConversation = async (e) => {
    e.preventDefault();
    if (!newChatForm.title.trim()) return;
    const reqKey = newChatForm.requestId.trim() || `chat_${Date.now()}`;
    const res = await apiFetch("/api/messages/conversations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: newChatForm.type,
        title: newChatForm.title.trim(),
        requestId: reqKey,
        allowedRoles: [newChatForm.recipientRole, userRole],
        participants: [
          { userId, role: userRole, name: userName },
          { userId: `${newChatForm.recipientRole}_general`, role: newChatForm.recipientRole, name: newChatForm.recipientRole.replace(/_/g, " ") },
        ],
      }),
    });
    if (res.ok) {
      const data = await res.json();
      setShowNewChat(false);
      setNewChatForm({ title: "", type: "direct", recipientRole: "hospital_staff", requestId: "" });
      await loadConversations();
      setSelectedConv(data.conversation);
    }
  };

  const filteredConversations = conversations.filter((c) => {
    const q = convSearch.toLowerCase();
    const matchesSearch =
      !q ||
      (c.title || "").toLowerCase().includes(q) ||
      (c.requestNumber || "").toLowerCase().includes(q) ||
      (c.lastMessagePreview || "").toLowerCase().includes(q);
    if (!matchesSearch) return false;
    if (filterType === "requests") return c.type === "request_thread";
    if (filterType === "groups") return ["department_group", "staff_group", "support"].includes(c.type);
    return true;
  });

  const pinnedMessages = messages.filter((m) => m.isPinned && !m.deletedForEveryone);

  return (
    <RolePortalLayout
      activeKey="messages"
      title="Clinical Messaging Hub"
      subtitle="Real-time participant-scoped communication for blood requisitions, care teams, and support"
      headerActions={
        <button
          type="button"
          className="cl-btn cl-btn-primary"
          onClick={() => setShowNewChat(true)}
        >
          <FaPlus /> <span>New Conversation</span>
        </button>
      }
    >
      <div className={`msg-hub ${selectedConv ? "has-active" : ""}`}>
        {/* Left Conversation Sidebar */}
        <div className="msg-sidebar">
          <div className="msg-sidebar-top">
            <div className="msg-search-box">
              <FaMagnifyingGlass size={13} color="#64748B" />
              <input
                type="text"
                placeholder="Search threads or request IDs..."
                value={convSearch}
                onChange={(e) => setConvSearch(e.target.value)}
              />
            </div>
            <div style={{ display: "flex", gap: 6 }}>
              {[
                { key: "all", label: "All" },
                { key: "requests", label: "Requisitions" },
                { key: "groups", label: "Teams & Support" },
              ].map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setFilterType(t.key)}
                  style={{
                    flex: 1,
                    padding: "6px 8px",
                    borderRadius: 8,
                    border: "1px solid #E5EAF0",
                    fontSize: "0.75rem",
                    fontWeight: 600,
                    cursor: "pointer",
                    background: filterType === t.key ? "#1769AA" : "#F5F9FD",
                    color: filterType === t.key ? "#FFFFFF" : "#243447",
                  }}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <div className="msg-conv-list">
            {filteredConversations.length === 0 ? (
              <div style={{ padding: 24, textAlign: "center", color: "#64748B", fontSize: "0.85rem" }}>
                No conversations yet. Start a clinical conversation or open a requisition thread.
              </div>
            ) : (
              filteredConversations.map((conv) => {
                const key = conv.requestId || conv.conversationKey || conv._id;
                const activeKey = selectedConv?.requestId || selectedConv?.conversationKey || selectedConv?._id;
                const isActive = key === activeKey;
                const peer = (conv.participants || []).find((p) => p.userId !== userId) || {};
                const peerOnline = peer.userId && onlineMap[peer.userId];
                const title = conv.title || peer.name || `Thread ${conv.requestNumber || key}`;
                const initials = title
                  .split(/\s+/)
                  .slice(0, 2)
                  .map((w) => w[0]?.toUpperCase() || "")
                  .join("") || "HC";

                return (
                  <button
                    key={key}
                    type="button"
                    className={`msg-conv-item ${isActive ? "is-active" : ""}`}
                    onClick={() => setSelectedConv(conv)}
                  >
                    <div className="msg-avatar">
                      {initials}
                      <span
                        className="msg-presence-dot"
                        style={{ background: peerOnline ? "#16803D" : "#94A3B8" }}
                        title={peerOnline ? "Online" : "Offline"}
                      />
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 6 }}>
                        <span style={{ fontWeight: 700, fontSize: "0.88rem", color: "#102A43", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                          {title}
                        </span>
                        <span style={{ fontSize: "0.7rem", color: "#64748B", flexShrink: 0 }}>
                          {conv.lastMessageAt ? new Date(conv.lastMessageAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : ""}
                        </span>
                      </div>
                      <div style={{ fontSize: "0.78rem", color: "#64748B", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", marginTop: 3 }}>
                        {conv.lastMessagePreview || "No messages yet"}
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Right Conversation Stage */}
        <div className="msg-stage">
          {!selectedConv ? (
            <div style={{ margin: "auto", textAlign: "center", maxWidth: 380, padding: 24 }}>
              <h3 style={{ color: "#102A43", marginBottom: 8 }}>Select a Clinical Conversation</h3>
              <p style={{ color: "#64748B", fontSize: "0.9rem", lineHeight: 1.6 }}>
                Communicate securely with care coordinators, blood bank staff, doctors, donors, and support teams with real-time delivery status.
              </p>
            </div>
          ) : (
            <>
              <div className="msg-stage-header">
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <button
                    type="button"
                    className="msg-mobile-back"
                    onClick={() => setSelectedConv(null)}
                    aria-label="Back to conversations"
                  >
                    <FaArrowLeft size={13} />
                  </button>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: "0.96rem", color: "#102A43" }}>
                      {selectedConv.title || `Thread ${selectedConv.requestNumber || selectedConv.requestId}`}
                    </div>
                    <div style={{ fontSize: "0.75rem", color: typingUser ? "#1769AA" : "#64748B", fontWeight: typingUser ? 600 : 400 }}>
                      {typingUser || `Ref: ${selectedConv.requestNumber || selectedConv.requestId}`}
                    </div>
                  </div>
                </div>

                <div className="msg-search-box" style={{ maxWidth: 220, padding: "5px 10px" }}>
                  <FaMagnifyingGlass size={12} color="#64748B" />
                  <input
                    type="text"
                    placeholder="Search thread..."
                    value={msgSearch}
                    onChange={(e) => setMsgSearch(e.target.value)}
                    style={{ fontSize: "0.8rem" }}
                  />
                </div>
              </div>

              {pinnedMessages.length > 0 && (
                <div
                  style={{
                    background: "#EFF6FF",
                    borderBottom: "1px solid #BFDBFE",
                    padding: "8px 18px",
                    fontSize: "0.78rem",
                    color: "#124A78",
                    display: "flex",
                    alignItems: "center",
                    gap: 8,
                  }}
                >
                  <FaThumbtack />
                  <strong>Pinned:</strong>
                  <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    {pinnedMessages[pinnedMessages.length - 1].message}
                  </span>
                </div>
              )}

              <div className="msg-stream">
                {loadingMsgs ? (
                  <div style={{ textAlign: "center", color: "#64748B", padding: 24 }}>Loading conversation history...</div>
                ) : messages.length === 0 ? (
                  <div style={{ textAlign: "center", color: "#64748B", padding: 24 }}>No messages yet in this thread.</div>
                ) : (
                  messages.map((m, idx) => {
                    const isMine = m.senderUserId === userId;
                    const dateLabel = m.createdAt ? new Date(m.createdAt).toLocaleDateString() : "";
                    const prevDateLabel = idx > 0 && messages[idx - 1].createdAt ? new Date(messages[idx - 1].createdAt).toLocaleDateString() : "";
                    const showDate = dateLabel && dateLabel !== prevDateLabel;
                    const isStarred = (m.starredBy || []).includes(userId);

                    return (
                      <React.Fragment key={m._id || idx}>
                        {showDate && <div className="msg-date-sep">{dateLabel}</div>}
                        <div className={`msg-bubble-row ${isMine ? "mine" : "theirs"}`}>
                          {!isMine && (
                            <span style={{ fontSize: "0.72rem", fontWeight: 700, color: "#64748B", marginBottom: 3, marginLeft: 4 }}>
                              {m.senderName} · {String(m.senderRole || "").replace(/_/g, " ")}
                            </span>
                          )}
                          <div className="msg-bubble">
                            {m.replyTo?.excerpt && (
                              <div
                                style={{
                                  borderLeft: `3px solid ${isMine ? "#93C5FD" : "#1769AA"}`,
                                  paddingLeft: 8,
                                  marginBottom: 6,
                                  fontSize: "0.76rem",
                                  opacity: 0.9,
                                }}
                              >
                                <div style={{ fontWeight: 700 }}>{m.replyTo.senderName}</div>
                                <div>{m.replyTo.excerpt}</div>
                              </div>
                            )}

                            <div style={{ fontStyle: m.deletedForEveryone ? "italic" : "normal", opacity: m.deletedForEveryone ? 0.8 : 1 }}>
                              {m.message}
                            </div>

                            {Array.isArray(m.attachments) &&
                              m.attachments.map((att, aIdx) => (
                                <div
                                  key={aIdx}
                                  style={{
                                    marginTop: 6,
                                    padding: "6px 10px",
                                    borderRadius: 8,
                                    background: isMine ? "rgba(255,255,255,0.16)" : "#F5F9FD",
                                    fontSize: "0.76rem",
                                    display: "flex",
                                    alignItems: "center",
                                    gap: 6,
                                  }}
                                >
                                  <FaPaperclip size={11} />
                                  <span>{att.fileName}</span>
                                </div>
                              ))}

                            <div style={{ display: "flex", alignItems: "center", justifyContent: "flex-end", gap: 6, marginTop: 5, fontSize: "0.68rem", opacity: 0.82 }}>
                              {m.isEdited && <span>(edited)</span>}
                              {isStarred && <FaStar color="#F59E0B" />}
                              {m.isPinned && <FaThumbtack />}
                              <span>{m.createdAt ? new Date(m.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : ""}</span>
                              {isMine &&
                                (m.deliveryStatus === "read" || m.read ? (
                                  <FaCheckDouble title="Read" />
                                ) : m.deliveryStatus === "delivered" ? (
                                  <FaCheckDouble title="Delivered" style={{ opacity: 0.7 }} />
                                ) : m.deliveryStatus === "sending" ? (
                                  <FaClock title="Sending" />
                                ) : (
                                  <FaCheck title="Sent" />
                                ))}
                            </div>
                          </div>

                          {/* Quick Reactions & Actions */}
                          {!m.deletedForEveryone && (
                            <div style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 4, flexWrap: "wrap" }}>
                              {(m.reactions || []).map((r, rIdx) => (
                                <span
                                  key={rIdx}
                                  style={{
                                    fontSize: "0.75rem",
                                    background: "#FFFFFF",
                                    border: "1px solid #E5EAF0",
                                    borderRadius: 12,
                                    padding: "1px 7px",
                                  }}
                                >
                                  {r.emoji}
                                </span>
                              ))}
                              <button type="button" onClick={() => setReplyTo(m)} title="Reply" style={{ border: "none", background: "none", color: "#64748B", cursor: "pointer", padding: 2 }}>
                                <FaReply size={11} />
                              </button>
                              <button type="button" onClick={() => handleReact(m._id, "👍")} title="Acknowledge" style={{ border: "none", background: "none", color: "#64748B", cursor: "pointer", padding: 2 }}>
                                👍
                              </button>
                              <button type="button" onClick={() => handleTogglePin(m._id)} title="Pin message" style={{ border: "none", background: "none", color: "#64748B", cursor: "pointer", padding: 2 }}>
                                <FaThumbtack size={11} />
                              </button>
                              <button type="button" onClick={() => handleToggleStar(m._id)} title="Star message" style={{ border: "none", background: "none", color: "#64748B", cursor: "pointer", padding: 2 }}>
                                <FaStar size={11} />
                              </button>
                              {isMine && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingMsg(m);
                                    setText(m.message);
                                  }}
                                  title="Edit"
                                  style={{ border: "none", background: "none", color: "#64748B", cursor: "pointer", padding: 2 }}
                                >
                                  <FaPen size={11} />
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => handleDelete(m._id, isMine ? "everyone" : "me")}
                                title={isMine ? "Delete for everyone" : "Delete for me"}
                                style={{ border: "none", background: "none", color: "#DC3545", cursor: "pointer", padding: 2 }}
                              >
                                <FaTrash size={11} />
                              </button>
                            </div>
                          )}
                        </div>
                      </React.Fragment>
                    );
                  })
                )}
                <div ref={bottomRef} />
              </div>

              {/* Composer */}
              <form className="msg-composer" onSubmit={handleSend}>
                {errorMsg && (
                  <div style={{ marginBottom: 8, padding: "6px 10px", background: "#FFF1F2", color: "#DC3545", borderRadius: 8, fontSize: "0.8rem", fontWeight: 600 }}>
                    {errorMsg}
                  </div>
                )}
                {(replyTo || editingMsg || pendingAttachment) && (
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      padding: "6px 10px",
                      marginBottom: 8,
                      background: "#EFF6FF",
                      borderRadius: 8,
                      fontSize: "0.78rem",
                      color: "#124A78",
                    }}
                  >
                    <span>
                      {editingMsg
                        ? `Editing: ${editingMsg.message}`
                        : replyTo
                        ? `Replying to ${replyTo.senderName}: ${replyTo.message?.slice(0, 60)}`
                        : `Attachment ready: ${pendingAttachment.fileName}`}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setReplyTo(null);
                        setEditingMsg(null);
                        setPendingAttachment(null);
                      }}
                      style={{ border: "none", background: "none", cursor: "pointer", color: "#124A78" }}
                    >
                      <FaXmark />
                    </button>
                  </div>
                )}

                {showEmojis && (
                  <div style={{ display: "flex", gap: 8, marginBottom: 8 }}>
                    {QUICK_EMOJIS.map((em) => (
                      <button
                        key={em}
                        type="button"
                        onClick={() => {
                          setText((prev) => prev + em);
                          setShowEmojis(false);
                        }}
                        style={{ border: "1px solid #E5EAF0", background: "#FFFFFF", borderRadius: 8, padding: "4px 8px", cursor: "pointer", fontSize: "1rem" }}
                      >
                        {em}
                      </button>
                    ))}
                  </div>
                )}

                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <input ref={fileInputRef} type="file" style={{ display: "none" }} onChange={handleAttachmentSelect} />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    title="Attach clinical document (max 5MB)"
                    style={{ width: 38, height: 38, borderRadius: 8, border: "1px solid #E5EAF0", background: "#F5F9FD", color: "#243447", cursor: "pointer", display: "grid", placeItems: "center" }}
                  >
                    <FaPaperclip />
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowEmojis((s) => !s)}
                    title="Insert emoji"
                    style={{ width: 38, height: 38, borderRadius: 8, border: "1px solid #E5EAF0", background: "#F5F9FD", color: "#243447", cursor: "pointer", display: "grid", placeItems: "center" }}
                  >
                    <FaFaceSmile />
                  </button>
                  <input
                    type="text"
                    value={text}
                    onChange={(e) => handleTyping(e.target.value)}
                    placeholder="Type a secure message..."
                    style={{
                      flex: 1,
                      height: 40,
                      borderRadius: 10,
                      border: "1px solid #E5EAF0",
                      padding: "0 14px",
                      fontSize: "0.9rem",
                      color: "#102A43",
                      outline: "none",
                    }}
                  />
                  <button type="submit" className="cl-btn cl-btn-primary" style={{ height: 40 }}>
                    <FaPaperPlane /> <span className="cl-hide-sm">{editingMsg ? "Save" : "Send"}</span>
                  </button>
                </div>
              </form>
            </>
          )}
        </div>
      </div>

      {/* New Conversation Modal */}
      {showNewChat && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setShowNewChat(false)}
          style={{ position: "fixed", inset: 0, background: "rgba(16,42,67,0.45)", zIndex: 2000, display: "grid", placeItems: "center", padding: 16 }}
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleCreateConversation}
            style={{ width: "100%", maxWidth: 440, background: "#FFFFFF", borderRadius: 16, border: "1px solid #E5EAF0", padding: 24, display: "flex", flexDirection: "column", gap: 14 }}
          >
            <h3 style={{ margin: 0, color: "#102A43" }}>Start Clinical Conversation</h3>
            <label style={{ fontSize: "0.84rem", fontWeight: 600, color: "#243447" }}>
              Subject / Title
              <input
                type="text"
                required
                value={newChatForm.title}
                onChange={(e) => setNewChatForm({ ...newChatForm, title: e.target.value })}
                placeholder="e.g. O- Crossmatch Coordination"
                style={{ width: "100%", marginTop: 6, padding: "10px 12px", borderRadius: 8, border: "1px solid #E5EAF0" }}
              />
            </label>
            <label style={{ fontSize: "0.84rem", fontWeight: 600, color: "#243447" }}>
              Channel Type
              <select
                value={newChatForm.type}
                onChange={(e) => setNewChatForm({ ...newChatForm, type: e.target.value })}
                style={{ width: "100%", marginTop: 6, padding: "10px 12px", borderRadius: 8, border: "1px solid #E5EAF0" }}
              >
                <option value="direct">One-to-One Care Thread</option>
                <option value="department_group">Department Group</option>
                <option value="staff_group">Staff Coordination Group</option>
                <option value="support">Platform Support Thread</option>
              </select>
            </label>
            <label style={{ fontSize: "0.84rem", fontWeight: 600, color: "#243447" }}>
              Recipient Team / Role
              <select
                value={newChatForm.recipientRole}
                onChange={(e) => setNewChatForm({ ...newChatForm, recipientRole: e.target.value })}
                style={{ width: "100%", marginTop: 6, padding: "10px 12px", borderRadius: 8, border: "1px solid #E5EAF0" }}
              >
                <option value="hospital_staff">Hospital Staff</option>
                <option value="blood_bank_staff">Blood Bank Staff</option>
                <option value="doctor">Doctor</option>
                <option value="lab_technician">Lab Technician</option>
                <option value="donor">Blood Donor</option>
                <option value="patient">Patient</option>
                <option value="super_admin">Platform Admin</option>
              </select>
            </label>
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, marginTop: 6 }}>
              <button type="button" className="cl-btn cl-btn-secondary" onClick={() => setShowNewChat(false)}>
                Cancel
              </button>
              <button type="submit" className="cl-btn cl-btn-primary">
                Open Thread
              </button>
            </div>
          </form>
        </div>
      )}
    </RolePortalLayout>
  );
}

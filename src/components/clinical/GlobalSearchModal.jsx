import React, { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { FaMagnifyingGlass, FaXmark, FaArrowRight } from "react-icons/fa6";
import { apiFetch } from "../../utils/apiConfig";

export default function GlobalSearchModal({ isOpen, onClose }) {
  const navigate = useNavigate();
  const inputRef = useRef(null);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (isOpen && inputRef.current) {
      setTimeout(() => inputRef.current?.focus(), 60);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setResults([]);
      return;
    }

    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await apiFetch(`/api/search?q=${encodeURIComponent(trimmed)}`);
        if (res && res.ok) {
          const data = await res.json();
          setResults(data.results || []);
        }
      } catch (_) {
        setResults([]);
      } finally {
        setLoading(false);
      }
    }, 240);

    return () => clearTimeout(timer);
  }, [query, isOpen]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Global clinical search"
      onClick={onClose}
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(16, 42, 67, 0.45)",
        backdropFilter: "blur(3px)",
        zIndex: 2000,
        display: "flex",
        alignItems: "flex-start",
        justifyContent: "center",
        paddingTop: 88,
        paddingLeft: 16,
        paddingRight: 16,
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: "100%",
          maxWidth: 620,
          background: "#FFFFFF",
          borderRadius: 16,
          border: "1px solid #E5EAF0",
          boxShadow: "0 20px 50px rgba(16, 42, 67, 0.2)",
          overflow: "hidden",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 12,
            padding: "14px 18px",
            borderBottom: "1px solid #E5EAF0",
          }}
        >
          <FaMagnifyingGlass style={{ color: "#1769AA", fontSize: "1rem", flexShrink: 0 }} />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search authorized blood banks, requests, or blood units..."
            style={{
              flex: 1,
              border: "none",
              outline: "none",
              fontSize: "0.95rem",
              color: "#102A43",
              background: "transparent",
            }}
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close search"
            style={{
              border: "1px solid #E5EAF0",
              background: "#F5F9FD",
              color: "#64748B",
              borderRadius: 8,
              width: 30,
              height: 30,
              display: "grid",
              placeItems: "center",
              cursor: "pointer",
            }}
          >
            <FaXmark />
          </button>
        </div>

        <div style={{ maxHeight: 360, overflowY: "auto", padding: 12 }}>
          {loading && (
            <div style={{ padding: "20px 12px", textAlign: "center", color: "#64748B", fontSize: "0.88rem" }}>
              Searching authorized records...
            </div>
          )}
          {!loading && query.trim().length < 2 && (
            <div style={{ padding: "20px 12px", textAlign: "center", color: "#64748B", fontSize: "0.86rem" }}>
              Enter at least 2 characters to search across permitted modules.
            </div>
          )}
          {!loading && query.trim().length >= 2 && results.length === 0 && (
            <div style={{ padding: "20px 12px", textAlign: "center", color: "#64748B", fontSize: "0.88rem" }}>
              No authorized matches found for "{query}".
            </div>
          )}
          {!loading &&
            results.map((item, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => {
                  navigate(item.route || "/");
                  onClose();
                }}
                style={{
                  width: "100%",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 12,
                  padding: "11px 14px",
                  borderRadius: 10,
                  border: "1px solid transparent",
                  background: "transparent",
                  cursor: "pointer",
                  textAlign: "left",
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.background = "#F5F9FD";
                  e.currentTarget.style.borderColor = "#E5EAF0";
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = "transparent";
                  e.currentTarget.style.borderColor = "transparent";
                }}
              >
                <div>
                  <div style={{ fontWeight: 700, fontSize: "0.9rem", color: "#102A43" }}>{item.title}</div>
                  <div style={{ fontSize: "0.78rem", color: "#64748B", marginTop: 2 }}>{item.subtitle}</div>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <span
                    style={{
                      fontSize: "0.72rem",
                      fontWeight: 700,
                      padding: "3px 8px",
                      borderRadius: 12,
                      background: "#EFF6FF",
                      color: "#1769AA",
                    }}
                  >
                    {item.type}
                  </span>
                  <FaArrowRight size={12} color="#64748B" />
                </div>
              </button>
            ))}
        </div>
      </div>
    </div>
  );
}

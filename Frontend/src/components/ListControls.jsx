// শেয়ার্ড সার্চ বার এবং Recent 5 + See More (+10) লিস্ট কন্ট্রোল (Seller ও Manager উভয়ের জন্য)

import { useState } from "react";
import { ArrowUpDown, ChevronDown, ChevronUp, Search } from "lucide-react";

export const INITIAL_LIST_LIMIT = 5;
export const LIST_LOAD_STEP = 10;

// Extract timestamp safely from common backend date fields
function extractTimestamp(item, getDate) {
  if (!item) return 0;
  const raw =
    typeof getDate === "function"
      ? getDate(item)
      : item.created_at ||
        item.applied_at ||
        item.date_joined ||
        item.updated_at ||
        item.uploaded_at ||
        item.booked_at ||
        item.paid_at ||
        item.processed_at ||
        item.event_time ||
        item.timestamp ||
        0;
  if (!raw) return 0;
  const ms = new Date(raw).getTime();
  return Number.isFinite(ms) ? ms : 0;
}

export function sortByTime(items = [], order = "DESC", getDate) {
  if (!Array.isArray(items) || items.length <= 1) return items || [];
  const mult = order === "ASC" ? 1 : -1;
  return [...items].sort((a, b) => (extractTimestamp(a, getDate) - extractTimestamp(b, getDate)) * mult);
}

export function useTimeSort(defaultOrder = "DESC") {
  const [orders, setOrders] = useState({});
  const getSort = (key) => orders[key] ?? defaultOrder;
  const setSort = (key, order) =>
    setOrders((prev) => ({ ...prev, [key]: order === "ASC" ? "ASC" : "DESC" }));
  return { getSort, setSort };
}

export function TimeSortSelect({ value = "DESC", onChange, isBn = true, style }) {
  return (
    <div style={{ position: "relative", display: "inline-flex", alignItems: "center", flexShrink: 0, ...style }}>
      <ArrowUpDown
        size={13}
        style={{
          position: "absolute",
          left: 9,
          color: "var(--color-text-subtle)",
          pointerEvents: "none",
        }}
      />
      <select
        aria-label={isBn ? "সময় অনুযায়ী সাজান" : "Sort by time"}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        style={{
          height: 36,
          borderRadius: 8,
          border: "1px solid var(--color-border)",
          padding: "0 10px 0 28px",
          fontSize: "0.82rem",
          background: "#fff",
          color: "var(--color-text)",
          cursor: "pointer",
        }}
      >
        <option value="DESC">{isBn ? "নতুন আগে (DESC)" : "Newest first (DESC)"}</option>
        <option value="ASC">{isBn ? "পুরোনো আগে (ASC)" : "Oldest first (ASC)"}</option>
      </select>
    </div>
  );
}

export function matchSearch(query, fields = []) {
  const needle = (query || "").trim().toLowerCase();
  if (!needle) return true;
  return fields.filter((v) => v !== null && v !== undefined && v !== "").join(" ").toLowerCase().includes(needle);
}

export function useListLimits(initial = INITIAL_LIST_LIMIT) {
  const [limits, setLimits] = useState({});

  const getLimit = (key) => limits[key] ?? initial;

  const showMore = (key, step = LIST_LOAD_STEP) => {
    setLimits((prev) => ({
      ...prev,
      [key]: (prev[key] ?? initial) + step,
    }));
  };

  const resetLimit = (key) => {
    setLimits((prev) => ({
      ...prev,
      [key]: initial,
    }));
  };

  return { getLimit, showMore, resetLimit };
}

export function SearchInput({ value, onChange, placeholder, style }) {
  return (
    <div style={{ position: "relative", minWidth: 0, width: "100%", maxWidth: 280, flex: "1 1 200px", ...style }}>
      <Search
        size={14}
        style={{
          position: "absolute",
          left: 10,
          top: "50%",
          transform: "translateY(-50%)",
          color: "var(--color-text-subtle)",
          pointerEvents: "none",
        }}
      />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        style={{
          width: "100%",
          height: 36,
          borderRadius: 8,
          border: "1px solid var(--color-border)",
          padding: "0 10px 0 32px",
          fontSize: "0.84rem",
          background: "#fff",
        }}
      />
    </div>
  );
}

export function SeeMoreBar({
  total,
  visible,
  onMore,
  onReset,
  tr,
  fmtDigits,
  step = LIST_LOAD_STEP,
  initial = INITIAL_LIST_LIMIT,
}) {
  if (!total || total <= initial) return null;
  const shown = Math.min(visible, total);
  const remaining = total - shown;
  const nextBatch = Math.min(step, remaining);

  return (
    <div
      style={{
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        flexWrap: "wrap",
        gap: 8,
        marginTop: 12,
        paddingTop: 10,
        borderTop: "1px dashed var(--color-border)",
      }}
    >
      <span style={{ fontSize: "0.8rem", color: "var(--color-text-muted)" }}>
        {tr(
          `দেখানো হচ্ছে ${fmtDigits(shown)} / ${fmtDigits(total)}টি`,
          `Showing ${shown} of ${total}`
        )}
      </span>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        {visible > initial && (
          <button
            type="button"
            className="btn-outline"
            style={{ height: 32, fontSize: "0.78rem", display: "inline-flex", alignItems: "center", gap: 4 }}
            onClick={onReset}
          >
            <ChevronUp size={14} />
            <span>{tr("কম দেখান", "Show Less")}</span>
          </button>
        )}
        {remaining > 0 && (
          <button
            type="button"
            className="btn-primary"
            style={{ height: 32, fontSize: "0.78rem", display: "inline-flex", alignItems: "center", gap: 4 }}
            onClick={onMore}
          >
            <ChevronDown size={14} />
            <span>
              {tr(
                `আরো দেখুন (+${fmtDigits(nextBatch)})`,
                `See More (+${nextBatch})`
              )}
            </span>
          </button>
        )}
      </div>
    </div>
  );
}

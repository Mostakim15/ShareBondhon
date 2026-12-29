import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { useLang } from "../context/LanguageContext";

/**
 * Accessible password input with show/hide eye toggle (works seamlessly inside form-group).
 */
export default function PasswordInput({
  value,
  onChange,
  placeholder,
  required = false,
  autoComplete,
  minLength,
  name,
  id,
  style,
}) {
  const [visible, setVisible] = useState(false);
  const { lang } = useLang();
  const isBn = lang === "bn";

  return (
    <div style={{ position: "relative", display: "flex", alignItems: "center", width: "100%" }}>
      <input
        id={id}
        name={name}
        type={visible ? "text" : "password"}
        required={required}
        minLength={minLength}
        autoComplete={autoComplete}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        style={{ paddingRight: 40, width: "100%", ...style }}
      />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        aria-label={
          visible
            ? isBn
              ? "পাসওয়ার্ড লুকান"
              : "Hide password"
            : isBn
            ? "পাসওয়ার্ড দেখুন"
            : "Show password"
        }
        title={
          visible
            ? isBn
              ? "পাসওয়ার্ড লুকান"
              : "Hide password"
            : isBn
            ? "পাসওয়ার্ড দেখুন"
            : "Show password"
        }
        style={{
          position: "absolute",
          right: 8,
          background: "transparent",
          border: "none",
          color: "#64748b",
          cursor: "pointer",
          padding: 4,
          display: "grid",
          placeItems: "center",
          borderRadius: 6,
        }}
      >
        {visible ? <EyeOff size={17} /> : <Eye size={17} />}
      </button>
    </div>
  );
}

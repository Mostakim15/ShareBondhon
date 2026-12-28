import { useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { useLang } from "../context/LanguageContext";

const BN_DIGITS = "০১২৩৪৫৬৭৮৯";
export const BD_PHONE_RE = /^01[3-9]\d{8}$/;

/**
 * Convert Bangla digits, strip spaces/dashes/non-digits, and auto-normalize
 * +880 / 880 / 00880 prefixes right in the UI into local 11-digit 01XXXXXXXXX.
 */
export function normalizeBdPhoneInput(raw) {
  if (!raw) return "";
  let digits = String(raw).replace(/[০-৯]/g, (ch) => String(BN_DIGITS.indexOf(ch)));
  digits = digits.replace(/\D/g, "");
  if (digits.startsWith("008801")) {
    digits = digits.slice(4);
  } else if (digits.startsWith("8801")) {
    digits = digits.slice(2);
  } else if (digits.startsWith("880") && digits.length > 3 && digits[3] === "1") {
    digits = "0" + digits.slice(3);
  }
  return digits.slice(0, 11);
}

export function isValidBdPhone(raw) {
  return BD_PHONE_RE.test(normalizeBdPhoneInput(raw));
}

function BangladeshFlagIcon() {
  return (
    <svg
      width="20"
      height="14"
      viewBox="0 0 20 14"
      fill="none"
      aria-hidden="true"
      className="bd-flag-icon"
    >
      <rect width="20" height="14" rx="2.5" fill="#006A4E" />
      <circle cx="9" cy="7" r="4" fill="#F42A41" />
    </svg>
  );
}

/**
 * Reusable Bangladeshi mobile input with tiny vector BD flag icon,
 * automatic +880 / 880 / Bangla-digit cleanup, and subtle valid-state tick.
 */
export default function BdPhoneInput({
  value = "",
  onChange,
  required = false,
  placeholder = "01XXXXXXXXX",
  style,
  inputStyle,
  disabled = false,
  autoComplete = "tel",
  name,
  id,
}) {
  const { lang } = useLang();
  const isBn = lang === "bn";
  const [touched, setTouched] = useState(false);
  const normalized = normalizeBdPhoneInput(value);
  const valid = BD_PHONE_RE.test(normalized);
  const showError = touched && normalized.length > 0 && !valid;

  const handleChange = (e) => {
    const clean = normalizeBdPhoneInput(e.target.value);
    onChange?.(clean);
  };

  return (
    <div className="bd-phone-field" style={style}>
      <div className={`bd-phone-wrap ${showError ? "is-error" : ""} ${valid ? "is-valid" : ""}`}>
        <span className="bd-phone-prefix" title={isBn ? "বাংলাদেশ (+৮৮০)" : "Bangladesh (+880)"}>
          <BangladeshFlagIcon />
        </span>
        <input
          id={id}
          name={name}
          type="tel"
          inputMode="tel"
          autoComplete={autoComplete}
          required={required}
          disabled={disabled}
          value={value}
          placeholder={placeholder}
          onChange={handleChange}
          onBlur={() => {
            setTouched(true);
            if (value !== normalized) onChange?.(normalized);
          }}
          className="bd-phone-input"
          style={inputStyle}
        />
        {valid && (
          <CheckCircle2
            size={15}
            className="bd-phone-check"
            aria-label={isBn ? "সঠিক বাংলাদেশি নম্বর" : "Valid Bangladeshi number"}
          />
        )}
      </div>
      {showError && (
        <span className="bd-phone-hint">
          {isBn
            ? "013–019 দিয়ে শুরু ১১ ডিজিটের নম্বর দিন (যেমন: 01XXXXXXXXX)"
            : "Enter an 11-digit BD number starting with 013–019 (e.g. 01XXXXXXXXX)"}
        </span>
      )}
    </div>
  );
}

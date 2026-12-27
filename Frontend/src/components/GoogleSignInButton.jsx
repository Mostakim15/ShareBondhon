import { useEffect, useRef } from "react";
import { ENV } from "../config/env";
import { useLang } from "../context/LanguageContext";

const GIS_SRC = "https://accounts.google.com/gsi/client";

function loadGisScript() {
  return new Promise((resolve, reject) => {
    if (window.google?.accounts?.id) {
      resolve(window.google);
      return;
    }
    const existing = document.querySelector(`script[src="${GIS_SRC}"]`);
    if (existing) {
      existing.addEventListener("load", () => resolve(window.google), { once: true });
      existing.addEventListener("error", reject, { once: true });
      return;
    }
    const script = document.createElement("script");
    script.src = GIS_SRC;
    script.async = true;
    script.defer = true;
    script.onload = () => resolve(window.google);
    script.onerror = reject;
    document.head.appendChild(script);
  });
}

// Official Google Identity Services button (no extra npm packages)
export default function GoogleSignInButton({
  onCredential,
  onError,
  text = "continue_with",
}) {
  const containerRef = useRef(null);
  const { lang } = useLang();
  const isBn = lang === "bn";
  const clientId = ENV.GOOGLE_CLIENT_ID;
  const onCredRef = useRef(onCredential);
  onCredRef.current = onCredential;

  useEffect(() => {
    if (!clientId || !containerRef.current) return;
    let cancelled = false;

    loadGisScript()
      .then((google) => {
        if (cancelled || !containerRef.current || !google?.accounts?.id) return;
        google.accounts.id.initialize({
          client_id: clientId,
          callback: (response) => {
            if (response?.credential) {
              onCredRef.current?.(response.credential);
            } else {
              onError?.(
                isBn
                  ? "Google থেকে টোকেন পাওয়া যায়নি। আবার চেষ্টা করুন।"
                  : "No credential received from Google. Please try again."
              );
            }
          },
        });
        containerRef.current.innerHTML = "";
        google.accounts.id.renderButton(containerRef.current, {
          theme: "outline",
          size: "large",
          shape: "pill",
          text,
          locale: isBn ? "bn" : "en",
          width: Math.min(360, containerRef.current.parentElement?.clientWidth || 320),
        });
      })
      .catch(() => {
        if (!cancelled) {
          onError?.(
            isBn
              ? "Google Sign-In লোড করা যায়নি। ইন্টারনেট সংযোগ যাচাই করুন।"
              : "Could not load Google Sign-In. Check your internet connection."
          );
        }
      });

    return () => {
      cancelled = true;
    };
  }, [clientId, isBn, text, onError]);

  if (!clientId) return null;

  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", width: "100%", margin: "12px 0" }}>
      <div ref={containerRef} style={{ minHeight: 42, display: "flex", justifyContent: "center" }} />
    </div>
  );
}

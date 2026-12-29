import { useEffect, useState } from "react";
import BdPhoneInput from "./BdPhoneInput";
import PasswordInput from "./PasswordInput";
import {
  ArrowLeft,
  ArrowRight,
  KeyRound,
  LogIn,
  ShieldCheck,
  ShoppingBag,
  Store,
  UserPlus,
  X,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useLang } from "../context/LanguageContext";
import { accountsApi } from "../services/endpoints";

const DEMO_ACCOUNTS = [
  { label: "Customer", email: "customer@sharebondhon.test" },
  { label: "Book Seller", email: "seller.books@sharebondhon.test" },
  { label: "Pharmacy", email: "seller.pharma@sharebondhon.test" },
  { label: "Pending Seller", email: "seller.pending@sharebondhon.test" },
  { label: "Manager", email: "manager@sharebondhon.test" },
];

// Upwork / Fiverr স্টাইল কনফিউশন-মুক্ত Auth মডাল:
// login -> choose_role -> register_customer / register_seller -> verify_otp
// login -> reset (3-step stepper)
export default function LoginModal({
  isOpen,
  initialScreen = "login",
  onClose,
  onNotify,
}) {
  const { login, saveTokensAndLoadUser } = useAuth();
  const { lang } = useLang();
  const isBn = lang === "bn";

  const [screen, setScreen] = useState(initialScreen);
  const [chosenRole, setChosenRole] = useState("customer"); // customer | seller
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Shared credentials
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  // Registration details
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [username, setUsername] = useState("");
  const [passwordConfirm, setPasswordConfirm] = useState("");
  const [tcAccepted, setTcAccepted] = useState(true);
  const [shopName, setShopName] = useState("");
  const [shopDescription, setShopDescription] = useState("");
  const [businessType, setBusinessType] = useState("SHOP");

  // OTP state
  const [otpEmail, setOtpEmail] = useState("");
  const [otpCode, setOtpCode] = useState("");

  // Password reset state
  const [resetStep, setResetStep] = useState(1);
  const [resetEmail, setResetEmail] = useState("");
  const [resetOtp, setResetOtp] = useState("");
  const [resetToken, setResetToken] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newPasswordConfirm, setNewPasswordConfirm] = useState("");

  useEffect(() => {
    if (isOpen) {
      setScreen(initialScreen);
      setError("");
      setSuccess("");
      setResetStep(1);
    }
  }, [isOpen, initialScreen]);

  if (!isOpen) return null;

  const goTo = (next) => {
    setError("");
    setSuccess("");
    setScreen(next);
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const session = await login(email.trim(), password);
      onNotify(
        isBn
          ? `স্বাগতম, ${session.user?.username || email}!`
          : `Welcome back, ${session.user?.username || email}!`,
        "success"
      );
      onClose();
    } catch (err) {
      // Unverified email হলে সহজেই OTP ভেরিফিকেশন স্ক্রিনে যাওয়ার অপশন দেখাই
      if (err.status === 403 && String(err.message).toLowerCase().includes("verification")) {
        setOtpEmail(email.trim());
      }
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleSignupSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");
    setLoading(true);
    try {
      const payload = {
        email: email.trim(),
        username: username.trim(),
        full_name: fullName.trim(),
        phone: phone.trim(),
        tc_accepted: tcAccepted,
        password,
        password_confirm: passwordConfirm,
      };
      const res =
        screen === "register_seller"
          ? await accountsApi.registerSeller({
              ...payload,
              shop_name: shopName.trim(),
              shop_description: shopDescription.trim(),
              business_type: businessType,
            })
          : await accountsApi.registerCustomer(payload);

      setOtpEmail(email.trim());
      setSuccess(
        isBn
          ? `${res.message} Django সার্ভার কনসোল থেকে ৬ ডিজিটের OTP কোডটি নিচে দিন।`
          : `${res.message} Enter the 6-digit OTP shown in your Django console.`
      );
      setScreen("verify_otp");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");
    setLoading(true);
    try {
      const tokens = await accountsApi.verifyEmail({
        email: otpEmail.trim(),
        otp: otpCode.trim(),
      });
      await saveTokensAndLoadUser(tokens);
      onNotify(
        isBn ? "ইমেইল ভেরিফিকেশন সম্পন্ন ও লগইন সফল!" : "Email verified and logged in!",
        "success"
      );
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleResendOtp = async () => {
    setError("");
    setSuccess("");
    try {
      const res = await accountsApi.resendOtp(otpEmail.trim());
      setSuccess(res.message);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleResetStep = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");
    setLoading(true);
    try {
      if (resetStep === 1) {
        const res = await accountsApi.requestPasswordReset(resetEmail.trim());
        setSuccess(
          isBn
            ? `${res.message} কনসোলে পাওয়া ৬ ডিজিটের কোডটি দিন।`
            : `${res.message} Enter the 6-digit OTP from console.`
        );
        setResetStep(2);
      } else if (resetStep === 2) {
        const res = await accountsApi.verifyPasswordResetOtp(resetEmail.trim(), resetOtp.trim());
        setResetToken(res.reset_token);
        setSuccess(isBn ? "OTP যাচাই সফল! নতুন পাসওয়ার্ড লিখুন।" : "OTP verified! Set a new password.");
        setResetStep(3);
      } else {
        const res = await accountsApi.confirmPasswordReset({
          email: resetEmail.trim(),
          reset_token: resetToken,
          password: newPassword,
          password_confirm: newPasswordConfirm,
        });
        setSuccess(res.message);
        setEmail(resetEmail.trim());
        setPassword("");
        setResetStep(1);
        setScreen("login");
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="modal-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label={isBn ? "শেয়ারবন্ধন অ্যাকাউন্ট" : "ShareBondhon Account"}
    >
      <div
        className="modal-card"
        style={{ maxWidth: screen === "choose_role" ? 580 : 460 }}
      >
        {/* ক্লিন টপ হেডার */}
        <div className="modal-header" style={{ marginBottom: 8 }}>
          <div style={{ flex: 1 }}>
            {screen === "login" && (
              <>
                <h2 className="display-font" style={{ fontSize: "1.6rem", color: "var(--color-primary)" }}>
                  {isBn ? "শেয়ারবন্ধনে স্বাগতম" : "Welcome to ShareBondhon"}
                </h2>
                <p style={{ color: "var(--color-text-muted)", fontSize: "0.9rem" }}>
                  {isBn ? "আপনার অ্যাকাউন্টে লগইন করুন" : "Log in to continue to your account"}
                </p>
              </>
            )}

            {screen === "choose_role" && (
              <>
                <h2 className="display-font" style={{ fontSize: "1.55rem", color: "var(--color-primary)" }}>
                  {isBn ? "আপনি কীভাবে যোগ দিতে চান?" : "How would you like to join?"}
                </h2>
                <p style={{ color: "var(--color-text-muted)", fontSize: "0.9rem" }}>
                  {isBn
                    ? "একটি ভূমিকা নির্বাচন করুন — পরে একই অ্যাকাউন্ট দিয়ে দুটোই করা যাবে"
                    : "Choose how you want to start — you can always buy and sell from one account"}
                </p>
              </>
            )}

            {(screen === "register_customer" || screen === "register_seller") && (
              <>
                <button type="button" className="auth-back-btn" onClick={() => goTo("choose_role")}>
                  <ArrowLeft size={15} />
                  <span>{isBn ? "ভূমিকা পরিবর্তন করুন" : "Change role"}</span>
                </button>
                <h2 className="display-font" style={{ fontSize: "1.5rem", color: "var(--color-primary)" }}>
                  {screen === "register_seller"
                    ? isBn
                      ? "বিক্রেতা / ফার্মেসি অ্যাকাউন্ট"
                      : "Create a Seller / Pharmacy account"
                    : isBn
                      ? "ক্রেতা / দাতা অ্যাকাউন্ট"
                      : "Create a Buyer / Donor account"}
                </h2>
              </>
            )}

            {screen === "verify_otp" && (
              <>
                <h2 className="display-font" style={{ fontSize: "1.5rem", color: "var(--color-primary)" }}>
                  {isBn ? "ইমেইল ভেরিফাই করুন" : "Verify your email"}
                </h2>
                <p style={{ color: "var(--color-text-muted)", fontSize: "0.88rem" }}>
                  {isBn
                    ? "আপনার ইমেইলে পাঠানো ৬ ডিজিটের কোডটি লিখুন"
                    : "Enter the 6-digit verification code sent to your email"}
                </p>
              </>
            )}

            {screen === "reset" && (
              <>
                <button type="button" className="auth-back-btn" onClick={() => goTo("login")}>
                  <ArrowLeft size={15} />
                  <span>{isBn ? "লগইনে ফিরুন" : "Back to login"}</span>
                </button>
                <h2 className="display-font" style={{ fontSize: "1.5rem", color: "var(--color-primary)" }}>
                  {isBn ? "পাসওয়ার্ড পুনরুদ্ধার" : "Reset your password"}
                </h2>
              </>
            )}
          </div>
          <button type="button" className="close-btn" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        {error && <div className="form-error">{error}</div>}
        {success && <div className="success-box">{success}</div>}

        {/* ১. ক্লিন লগইন স্ক্রিন */}
        {screen === "login" && (
          <>
            <form onSubmit={handleLogin}>
              <div className="form-field">
                <label>{isBn ? "ইমেইল ঠিকানা" : "Email address"}</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com"
                />
              </div>
              <div className="form-field">
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <label>{isBn ? "পাসওয়ার্ড" : "Password"}</label>
                  <button
                    type="button"
                    className="auth-link-btn"
                    style={{ fontSize: "0.8rem" }}
                    onClick={() => {
                      setResetEmail(email);
                      setResetStep(1);
                      goTo("reset");
                    }}
                  >
                    {isBn ? "পাসওয়ার্ড ভুলে গেছেন?" : "Forgot password?"}
                  </button>
                </div>
                <PasswordInput
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  autoComplete="current-password"
                />
              </div>

              <button type="submit" className="checkout-btn" disabled={loading}>
                <LogIn size={18} />
                <span>
                  {loading
                    ? isBn
                      ? "লগইন হচ্ছে..."
                      : "Signing in..."
                    : isBn
                      ? "লগইন করুন"
                      : "Log in"}
                </span>
              </button>
            </form>

            {otpEmail && (
              <div style={{ textAlign: "center", marginTop: 10 }}>
                <button type="button" className="auth-link-btn" onClick={() => goTo("verify_otp")}>
                  {isBn ? "ইমেইল OTP ভেরিফাই করতে এখানে ক্লিক করুন →" : "Verify email OTP →"}
                </button>
              </div>
            )}

            <div className="auth-divider-footer">
              {isBn ? "শেয়ারবন্ধনে নতুন? " : "New to ShareBondhon? "}
              <button type="button" className="auth-link-btn" onClick={() => goTo("choose_role")}>
                {isBn ? "সাইনআপ করুন" : "Sign up"}
              </button>
            </div>

            {import.meta.env.DEV && (
              <details className="auth-demo-toggle">
                <summary>
                  {isBn ? "ডেভেলপার / টেস্টিং ডেমো অ্যাকাউন্ট" : "Developer / testing demo accounts"}
                </summary>
                <div className="demo-hint" style={{ marginTop: 8, textAlign: "left" }}>
                  <div className="numeric" style={{ fontSize: "0.78rem" }}>
                    Password: <strong>ShareBondhon@2026!</strong>
                  </div>
                  <div className="quick-role-grid">
                    {DEMO_ACCOUNTS.map((acc) => (
                      <button
                        key={acc.email}
                        type="button"
                        className="quick-role-btn"
                        onClick={() => {
                          setEmail(acc.email);
                          setPassword("ShareBondhon@2026!");
                        }}
                      >
                        {acc.label}
                      </button>
                    ))}
                  </div>
                </div>
              </details>
            )}
          </>
        )}

        {/* ২. Upwork / Fiverr স্টাইল Role Chooser */}
        {screen === "choose_role" && (
          <>
            <div className="auth-role-grid">
              <button
                type="button"
                className={`auth-role-card ${chosenRole === "customer" ? "selected" : ""}`}
                onClick={() => setChosenRole("customer")}
              >
                <span className="auth-role-radio" />
                <span className="auth-role-icon"><ShoppingBag size={22} /></span>
                <span className="auth-role-title">
                  {isBn ? "আমি ক্রেতা বা দাতা" : "I'm a buyer or donor"}
                </span>
                <span className="auth-role-desc">
                  {isBn
                    ? "সাশ্রয়ী বই, কাপড়, প্রয়োজনীয় ওষুধ কিনুন এবং কমিউনিটি শেয়ারিংয়ে অংশ নিন।"
                    : "Shop affordable books, clothes, verified medicines, and share essentials."}
                </span>
              </button>

              <button
                type="button"
                className={`auth-role-card ${chosenRole === "seller" ? "selected" : ""}`}
                onClick={() => setChosenRole("seller")}
              >
                <span className="auth-role-radio" />
                <span className="auth-role-icon"><Store size={22} /></span>
                <span className="auth-role-title">
                  {isBn ? "আমি বিক্রেতা বা ফার্মেসি" : "I'm a seller or pharmacy"}
                </span>
                <span className="auth-role-desc">
                  {isBn
                    ? "সেকেন্ড-হ্যান্ড পণ্য, বই, কাপড় বা অনুমোদিত ওষুধ তালিকাভুক্ত করে আয় করুন।"
                    : "List reused goods, books, clothes, or licensed medicines and manage orders."}
                </span>
              </button>
            </div>

            <button
              type="button"
              className="checkout-btn"
              style={{ marginTop: 0 }}
              onClick={() =>
                goTo(chosenRole === "seller" ? "register_seller" : "register_customer")
              }
            >
              <span>
                {chosenRole === "seller"
                  ? isBn
                    ? "বিক্রেতা হিসেবে এগিয়ে যান"
                    : "Continue as Seller"
                  : isBn
                    ? "ক্রেতা হিসেবে এগিয়ে যান"
                    : "Continue as Buyer"}
              </span>
              <ArrowRight size={18} />
            </button>

            <div className="auth-divider-footer">
              {isBn ? "ইতিমধ্যে অ্যাকাউন্ট আছে? " : "Already have an account? "}
              <button type="button" className="auth-link-btn" onClick={() => goTo("login")}>
                {isBn ? "লগইন করুন" : "Log in"}
              </button>
            </div>
          </>
        )}

        {/* ৩. কাস্টমার বা সেলার সাইনআপ ফর্ম */}
        {(screen === "register_customer" || screen === "register_seller") && (
          <form onSubmit={handleSignupSubmit}>
            <div className="form-grid">
              <div className="form-field">
                <label>{isBn ? "পূর্ণ নাম *" : "Full name *"}</label>
                <input required value={fullName} onChange={(e) => setFullName(e.target.value)} />
              </div>
              <div className="form-field">
                <label>{isBn ? "ফোন নম্বর" : "Phone number"}</label>
                <BdPhoneInput value={phone} onChange={setPhone} />
              </div>
            </div>
            <div className="form-grid">
              <div className="form-field">
                <label>{isBn ? "ইমেইল *" : "Email *"}</label>
                <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
              </div>
              <div className="form-field">
                <label>{isBn ? "ইউজারনেম (ঐচ্ছিক)" : "Username (optional)"}</label>
                <input value={username} onChange={(e) => setUsername(e.target.value)} />
              </div>
            </div>

            {screen === "register_seller" && (
              <>
                <div className="form-grid">
                  <div className="form-field">
                    <label>{isBn ? "দোকানের নাম *" : "Shop name *"}</label>
                    <input required value={shopName} onChange={(e) => setShopName(e.target.value)} />
                  </div>
                  <div className="form-field">
                    <label>{isBn ? "ব্যবসার ধরণ *" : "Business type *"}</label>
                    <select value={businessType} onChange={(e) => setBusinessType(e.target.value)}>
                      <option value="INDIVIDUAL">Individual</option>
                      <option value="SHOP">Shop</option>
                      <option value="PHARMACY">Pharmacy</option>
                      <option value="ORGANIZATION">Organization</option>
                    </select>
                  </div>
                </div>
                <div className="form-field">
                  <label>{isBn ? "দোকানের সংক্ষিপ্ত বিবরণ" : "Shop description"}</label>
                  <input value={shopDescription} onChange={(e) => setShopDescription(e.target.value)} />
                </div>
              </>
            )}

            <div className="form-grid">
              <div className="form-field">
                <label>{isBn ? "পাসওয়ার্ড *" : "Password *"}</label>
                <PasswordInput required value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" />
              </div>
              <div className="form-field">
                <label>{isBn ? "নিশ্চিত করুন *" : "Confirm *"}</label>
                <PasswordInput required value={passwordConfirm} onChange={(e) => setPasswordConfirm(e.target.value)} autoComplete="new-password" />
              </div>
            </div>

            <label style={{ display: "flex", gap: 8, alignItems: "center", fontSize: "0.85rem", marginBottom: 14 }}>
              <input type="checkbox" checked={tcAccepted} onChange={(e) => setTcAccepted(e.target.checked)} />
              <span>
                {isBn
                  ? "আমি শেয়ারবন্ধনের শর্তাবলী ও গোপনীয়তা নীতি মেনে নিচ্ছি"
                  : "I agree to ShareBondhon's Terms and Privacy Policy"}
              </span>
            </label>

            <button type="submit" className="checkout-btn" disabled={loading}>
              <UserPlus size={18} />
              <span>
                {loading
                  ? isBn
                    ? "অ্যাকাউন্ট তৈরি হচ্ছে..."
                    : "Creating account..."
                  : isBn
                    ? "অ্যাকাউন্ট তৈরি করুন"
                    : "Create account"}
              </span>
            </button>
          </form>
        )}

        {/* ৪. OTP ভেরিফিকেশন স্ক্রিন (শুধু সাইনআপ বা আনভেরিফায়েড লগইনের পর দেখায়) */}
        {screen === "verify_otp" && (
          <form onSubmit={handleVerifyOtp}>
            <div className="form-field">
              <label>{isBn ? "ইমেইল" : "Email"}</label>
              <input type="email" required value={otpEmail} onChange={(e) => setOtpEmail(e.target.value)} />
            </div>
            <div className="form-field">
              <label>{isBn ? "৬ ডিজিটের OTP কোড" : "6-digit OTP code"}</label>
              <input
                required
                maxLength={6}
                className="numeric"
                style={{ fontSize: "1.2rem", letterSpacing: "0.28em", textAlign: "center" }}
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value)}
                placeholder="••••••"
              />
            </div>
            <button type="submit" className="checkout-btn" disabled={loading}>
              <ShieldCheck size={18} />
              <span>{loading ? (isBn ? "যাচাই হচ্ছে..." : "Verifying...") : isBn ? "যাচাই ও প্রবেশ করুন" : "Verify & Continue"}</span>
            </button>
            <div style={{ textAlign: "center", marginTop: 12 }}>
              <button type="button" className="auth-link-btn" onClick={handleResendOtp}>
                {isBn ? "কোড পাননি? পুনরায় পাঠান" : "Didn't receive code? Resend"}
              </button>
            </div>
          </form>
        )}

        {/* ৫. ৩-ধাপের পাসওয়ার্ড রিসেট (Progress Stepper সহ) */}
        {screen === "reset" && (
          <form onSubmit={handleResetStep}>
            <div className="auth-stepper" aria-label="Reset progress">
              <span className={`auth-step-dot ${resetStep >= 1 ? "active" : ""}`} />
              <span className={`auth-step-dot ${resetStep >= 2 ? "active" : ""}`} />
              <span className={`auth-step-dot ${resetStep >= 3 ? "active" : ""}`} />
            </div>
            {resetStep === 1 && (
              <div className="form-field">
                <label>{isBn ? "আপনার নিবন্ধিত ইমেইল" : "Your registered email"}</label>
                <input type="email" required value={resetEmail} onChange={(e) => setResetEmail(e.target.value)} />
              </div>
            )}
            {resetStep === 2 && (
              <div className="form-field">
                <label>{isBn ? "ইমেইল / কনসোলের ৬ ডিজিট OTP" : "6-digit OTP code"}</label>
                <input required maxLength={6} value={resetOtp} onChange={(e) => setResetOtp(e.target.value)} />
              </div>
            )}
            {resetStep === 3 && (
              <div className="form-grid">
                <div className="form-field">
                  <label>{isBn ? "নতুন পাসওয়ার্ড" : "New password"}</label>
                  <PasswordInput required value={newPassword} onChange={(e) => setNewPassword(e.target.value)} autoComplete="new-password" />
                </div>
                <div className="form-field">
                  <label>{isBn ? "নিশ্চিত করুন" : "Confirm password"}</label>
                  <PasswordInput required value={newPasswordConfirm} onChange={(e) => setNewPasswordConfirm(e.target.value)} autoComplete="new-password" />
                </div>
              </div>
            )}
            <button type="submit" className="checkout-btn" disabled={loading}>
              <KeyRound size={18} />
              <span>
                {loading
                  ? isBn
                    ? "অপেক্ষা করুন..."
                    : "Please wait..."
                  : resetStep === 1
                    ? isBn
                      ? "রিসেট কোড পাঠান"
                      : "Send reset code"
                    : resetStep === 2
                      ? isBn
                        ? "OTP যাচাই করুন"
                        : "Verify OTP"
                      : isBn
                        ? "পাসওয়ার্ড আপডেট করুন"
                        : "Update password"}
              </span>
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

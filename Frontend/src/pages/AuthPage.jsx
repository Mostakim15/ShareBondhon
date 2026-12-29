import { useEffect, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  KeyRound,
  LogIn,
  ShieldCheck,
  ShoppingBag,
  Store,
  UserPlus,
} from "lucide-react";
import BdPhoneInput from "../components/BdPhoneInput";
import BrandLogo from "../components/BrandLogo";
import GoogleSignInButton from "../components/GoogleSignInButton";
import PasswordInput from "../components/PasswordInput";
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

// ডেডিকেটেড ফুল-পেজ Auth স্ক্রিন (কোনো ক্র্যাম্পড পপআপ নয় — Upwork / Fiverr স্টাইল)
// Flow: login | choose_role -> register_customer / register_seller -> verify_otp | reset
export default function AuthPage({
  initialScreen = "login",
  onSuccess,
  onBackToStore,
  onNotify,
}) {
  const { login, saveTokensAndLoadUser } = useAuth();
  const { lang } = useLang();
  const isBn = lang === "bn";

  const [screen, setScreen] = useState(initialScreen);
  const [chosenRole, setChosenRole] = useState("customer");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const t = setTimeout(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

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
    setScreen(initialScreen);
    setError("");
    setSuccess("");
    setResetStep(1);
  }, [initialScreen]);

  const goTo = (next) => {
    setError("");
    setSuccess("");
    setScreen(next);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  // সংক্ষিপ্ত password hint যাচাই (সাবমিটের আগেই ইউজারকে বুঝতে সাহায্য করে)
  const emailLocal = (email.split("@")[0] || "").toLowerCase();
  const userToken = (username || emailLocal).trim().toLowerCase();
  const passwordTooSimilar =
    password.length >= 4 &&
    userToken.length >= 3 &&
    password.toLowerCase().includes(userToken);

  const handleGoogleCredential = async (credential, role = "customer") => {
    setError("");
    setLoading(true);
    try {
      const tokens = await accountsApi.googleAuth(
        credential,
        role,
        role === "seller" ? shopName.trim() : ""
      );
      await saveTokensAndLoadUser(tokens);
      if (role === "seller") {
        onNotify(
          isBn
            ? "Google দিয়ে সেলার অ্যাকাউন্ট খোলা হয়েছে! অনুগ্রহ করে প্রোফাইল ১০০% সম্পূর্ণ করুন (ম্যানেজার অনুমোদনের আগ পর্যন্ত PENDING থাকবে)।"
            : "Seller account created with Google! Please complete your profile to 100% (stays PENDING until approved).",
          "success"
        );
        onSuccess("seller");
      } else {
        onNotify(
          tokens.is_new_user
            ? isBn
              ? "স্বাগতম! Google দিয়ে সফলভাবে অ্যাকাউন্ট খোলা হয়েছে (OTP/পাসওয়ার্ড ছাড়াই)।"
              : "Welcome! Account created with Google (no OTP or password needed)."
            : isBn
              ? "Google দিয়ে সফলভাবে লগইন হয়েছে!"
              : "Signed in with Google!",
          "success"
        );
        onSuccess();
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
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
      onSuccess();
    } catch (err) {
      if (err.status === 403 && String(err.message).toLowerCase().includes("verification")) {
        setOtpEmail(email.trim());
      }
      if (err.retryAfter > 0) setCooldown(err.retryAfter);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleSignupSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (password.length < 8) {
      setError(
        isBn
          ? "পাসওয়ার্ড কমপক্ষে ৮ অক্ষরের হতে হবে।"
          : "Password must be at least 8 characters long."
      );
      return;
    }
    if (password !== passwordConfirm) {
      setError(
        isBn ? "দুটি পাসওয়ার্ড এক হয়নি।" : "Passwords do not match."
      );
      return;
    }
    if (passwordTooSimilar) {
      setError(
        isBn
          ? "পাসওয়ার্ডটি আপনার ইমেইল বা ইউজারনেমের সাথে মিলে যাচ্ছে — একটু ভিন্ন পাসওয়ার্ড দিন।"
          : "Avoid using your email or username inside your password."
      );
      return;
    }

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
          ? "রেজিস্ট্রেশন সফল হয়েছে! ইমেইলে পাঠানো ৬ ডিজিটের ভেরিফিকেশন কোডটি নিচে লিখুন।"
          : "Registration successful! Enter the 6-digit verification code sent to your email."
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
      onSuccess();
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
            ? "আপনার ইমেইলে ৬ ডিজিটের একটি রিসেট কোড পাঠানো হয়েছে।"
            : "A 6-digit reset code has been sent to your email."
        );
        setResetStep(2);
      } else if (resetStep === 2) {
        const res = await accountsApi.verifyPasswordResetOtp(resetEmail.trim(), resetOtp.trim());
        setResetToken(res.reset_token);
        setSuccess(isBn ? "OTP যাচাই সফল! নতুন পাসওয়ার্ড দিন।" : "OTP verified! Set a new password.");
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
    <section className="auth-page">
      <div style={{ width: "100%", maxWidth: screen === "choose_role" || screen === "register_seller" ? 640 : 520, marginBottom: 14 }}>
        <button type="button" className="auth-back-btn" onClick={onBackToStore}>
          <ArrowLeft size={16} />
          <span>{isBn ? "মার্কেটে ফিরে যান" : "Back to Store"}</span>
        </button>
      </div>

      <div className={`auth-page-card ${screen === "choose_role" || screen === "register_seller" ? "wide" : ""}`}>
        {/* ব্র্যান্ড লোগো */}
        <div className="auth-brand-wrap">
          <BrandLogo variant="auth" />
        </div>

        {/* পেজ হেডার */}
        <div style={{ marginBottom: 18 }}>
          {screen === "login" && (
            <>
              <h1 className="display-font" style={{ fontSize: "1.9rem", color: "var(--color-primary)" }}>
                {isBn ? "শেয়ারবন্ধনে লগইন করুন" : "Log in to ShareBondhon"}
              </h1>
              <p style={{ color: "var(--color-text-muted)", fontSize: "0.94rem" }}>
                {isBn
                  ? "আপনার ইমেইল ও পাসওয়ার্ড দিয়ে নিরাপদে প্রবেশ করুন"
                  : "Enter your email and password to continue"}
              </p>
            </>
          )}

          {screen === "choose_role" && (
            <>
              <h1 className="display-font" style={{ fontSize: "1.85rem", color: "var(--color-primary)" }}>
                {isBn ? "আপনি কীভাবে যোগ দিতে চান?" : "How would you like to join?"}
              </h1>
              <p style={{ color: "var(--color-text-muted)", fontSize: "0.94rem" }}>
                {isBn
                  ? "একটি অপশন বেছে নিন — পরে একই অ্যাকাউন্ট দিয়ে কেনা ও বিক্রি দুটোই করা যাবে"
                  : "Pick how you want to start — you can always buy and sell from one account"}
              </p>
            </>
          )}

          {(screen === "register_customer" || screen === "register_seller") && (
            <>
              <button type="button" className="auth-back-btn" onClick={() => goTo("choose_role")}>
                <ArrowLeft size={15} />
                <span>{isBn ? "ভূমিকা পরিবর্তন করুন" : "Change role"}</span>
              </button>
              <h1 className="display-font" style={{ fontSize: "1.75rem", color: "var(--color-primary)" }}>
                {screen === "register_seller"
                  ? isBn
                    ? "বিক্রেতা / ফার্মেসি অ্যাকাউন্ট খুলুন"
                    : "Create a Seller / Pharmacy account"
                  : isBn
                    ? "ক্রেতা / দাতা অ্যাকাউন্ট খুলুন"
                    : "Create a Buyer / Donor account"}
              </h1>
              <p style={{ color: "var(--color-text-muted)", fontSize: "0.9rem" }}>
                {isBn
                  ? "নিচের তথ্যগুলো পূরণ করুন। সাইনআপের পর ইমেইলে একটি ৬ ডিজিট কোড যাবে।"
                  : "Complete the details below. You will verify your email with a 6-digit code."}
              </p>
            </>
          )}

          {screen === "verify_otp" && (
            <>
              <h1 className="display-font" style={{ fontSize: "1.75rem", color: "var(--color-primary)" }}>
                {isBn ? "ইমেইল ভেরিফাই করুন" : "Verify your email"}
              </h1>
              <p style={{ color: "var(--color-text-muted)", fontSize: "0.9rem" }}>
                {isBn
                  ? "আপনার ইমেইলে পাঠানো ৬ ডিজিটের কোডটি নিচে লিখুন (মেয়াদ ৫ মিনিট)"
                  : "Enter the 6-digit code sent to your email (expires in 5 minutes)"}
              </p>
            </>
          )}

          {screen === "reset" && (
            <>
              <button type="button" className="auth-back-btn" onClick={() => goTo("login")}>
                <ArrowLeft size={15} />
                <span>{isBn ? "লগইনে ফিরুন" : "Back to login"}</span>
              </button>
              <h1 className="display-font" style={{ fontSize: "1.75rem", color: "var(--color-primary)" }}>
                {isBn ? "পাসওয়ার্ড পুনরুদ্ধার" : "Reset your password"}
              </h1>
            </>
          )}
        </div>

        {error && <div className="form-error">{error}</div>}
        {success && <div className="success-box">{success}</div>}

        {/* ১. লগইন */}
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
                    style={{ fontSize: "0.82rem" }}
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

              <button type="submit" className="checkout-btn" disabled={loading || cooldown > 0}>
                <LogIn size={18} />
                <span>
                  {cooldown > 0
                    ? isBn
                      ? `অপেক্ষা করুন (${cooldown} সেকেন্ড)`
                      : `Please wait (${cooldown}s)`
                    : loading
                    ? isBn ? "লগইন হচ্ছে..." : "Signing in..."
                    : isBn ? "লগইন করুন" : "Log in"}
                </span>
              </button>
            </form>

            <div style={{ textAlign: "center", fontSize: "0.82rem", color: "var(--color-text-subtle)", margin: "12px 0 4px" }}>
              {isBn ? "অথবা Google দিয়ে (কোনো OTP লাগবে না)" : "or continue with Google (no OTP required)"}
            </div>
            <GoogleSignInButton
              text="continue_with"
              onCredential={(cred) => handleGoogleCredential(cred, "customer")}
              onError={setError}
            />

            {otpEmail && (
              <div style={{ textAlign: "center", marginTop: 12 }}>
                <button type="button" className="auth-link-btn" onClick={() => goTo("verify_otp")}>
                  {isBn ? "ইমেইল OTP ভেরিফাই করতে ক্লিক করুন →" : "Verify email OTP →"}
                </button>
              </div>
            )}

            <div className="auth-divider-footer">
              {isBn ? "শেয়ারবন্ধনে নতুন? " : "New to ShareBondhon? "}
              <button type="button" className="auth-link-btn" onClick={() => goTo("choose_role")}>
                {isBn ? "নতুন অ্যাকাউন্ট খুলুন" : "Sign up"}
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
                    ? "সাশ্রয়ী বই, কাপড়, যাচাইকৃত ওষুধ কিনুন এবং অনুদানে অংশ নিন।"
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
                    ? "সেকেন্ড-হ্যান্ড পণ্য, বই, কাপড় বা অনুমোদিত ওষুধ তালিকাভুক্ত করে বিক্রি করুন।"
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
                  ? isBn ? "বিক্রেতা হিসেবে এগিয়ে যান" : "Continue as Seller"
                  : isBn ? "ক্রেতা হিসেবে এগিয়ে যান" : "Continue as Buyer"}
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

        {/* ৩. কাস্টমার / সেলার রেজিস্ট্রেশন ফর্ম (Short Password Instruction সহ) */}
        {(screen === "register_customer" || screen === "register_seller") && (
          <>
            <div style={{ background: "var(--color-primary-tint)", border: "1px solid #99f6e4", borderRadius: 12, padding: "10px 12px", marginBottom: 14 }}>
              <div style={{ textAlign: "center", fontSize: "0.84rem", fontWeight: 600, color: "var(--color-primary-dark)", marginBottom: 4 }}>
                {screen === "register_seller"
                  ? isBn
                    ? "Google দিয়ে দ্রুত সেলার রেজিস্ট্রেশন (বাকি তথ্য পূরণ না হওয়া পর্যন্ত PENDING থাকবে)"
                    : "Quick Seller Sign-Up with Google (stays PENDING until profile is completed)"
                  : isBn
                    ? "Google দিয়ে দ্রুত সাইনআপ (কোনো OTP বা পাসওয়ার্ড লাগবে না — চাইলে পরে সেট করবেন)"
                    : "Quick Sign-Up with Google (no OTP or password needed — set a password later if you want)"}
              </div>
              <GoogleSignInButton
                text="signup_with"
                onCredential={(cred) =>
                  handleGoogleCredential(cred, screen === "register_seller" ? "seller" : "customer")
                }
                onError={setError}
              />
            </div>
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
                <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@example.com" />
              </div>
              <div className="form-field">
                <label>{isBn ? "ইউজারনেম (ঐচ্ছিক)" : "Username (optional)"}</label>
                <input value={username} onChange={(e) => setUsername(e.target.value)} placeholder="e.g. my_shop" />
              </div>
            </div>

            {screen === "register_seller" && (
              <>
                <div className="form-grid">
                  <div className="form-field">
                    <label>{isBn ? "দোকানের নাম *" : "Shop name *"}</label>
                    <input required value={shopName} onChange={(e) => setShopName(e.target.value)} placeholder="Campus Books BD" />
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
                  <input value={shopDescription} onChange={(e) => setShopDescription(e.target.value)} placeholder={isBn ? "আপনি কী বিক্রি করবেন?" : "What do you sell?"} />
                </div>
              </>
            )}

            <div className="form-grid">
              <div className="form-field">
                <label>{isBn ? "পাসওয়ার্ড *" : "Password *"}</label>
                <PasswordInput
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  autoComplete="new-password"
                />
                <span className={`field-hint ${passwordTooSimilar ? "warn" : ""}`}>
                  {passwordTooSimilar
                    ? isBn
                      ? "⚠ ইমেইল বা ইউজারনেম পাসওয়ার্ডে রাখবেন না।"
                      : "⚠ Do not include your email or username."
                    : isBn
                      ? "কমপক্ষে ৮ অক্ষর; অক্ষর, সংখ্যা ও চিহ্ন ব্যবহার করুন (ইমেইল/ইউজারনেমের সাথে মিল নয়)।"
                      : "At least 8 chars, mixed letters/numbers/symbols, not similar to email/username."}
                </span>
              </div>
              <div className="form-field">
                <label>{isBn ? "পাসওয়ার্ড নিশ্চিত করুন *" : "Confirm password *"}</label>
                <PasswordInput
                  required
                  value={passwordConfirm}
                  onChange={(e) => setPasswordConfirm(e.target.value)}
                  placeholder="••••••••"
                  autoComplete="new-password"
                />
                {passwordConfirm && (
                  <span className={`field-hint ${password === passwordConfirm ? "ok" : "warn"}`}>
                    {password === passwordConfirm
                      ? isBn ? "✓ পাসওয়ার্ড মিলেছে" : "✓ Passwords match"
                      : isBn ? "⚠ পাসওয়ার্ড মিলছে না" : "⚠ Passwords do not match"}
                  </span>
                )}
              </div>
            </div>

            <label style={{ display: "flex", gap: 8, alignItems: "center", fontSize: "0.86rem", margin: "6px 0 14px" }}>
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
                  ? isBn ? "অ্যাকাউন্ট তৈরি হচ্ছে..." : "Creating account..."
                  : isBn ? "অ্যাকাউন্ট তৈরি করুন" : "Create account"}
              </span>
            </button>

            <div className="auth-divider-footer">
              {isBn ? "ইতিমধ্যে অ্যাকাউন্ট আছে? " : "Already have an account? "}
              <button type="button" className="auth-link-btn" onClick={() => goTo("login")}>
                {isBn ? "লগইন করুন" : "Log in"}
              </button>
            </div>
          </form>
          </>
        )}

        {/* ৪. OTP ভেরিফিকেশন */}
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
                style={{ fontSize: "1.3rem", letterSpacing: "0.3em", textAlign: "center" }}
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

        {/* ৫. ৩-ধাপের পাসওয়ার্ড রিসেট */}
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
                <label>{isBn ? "৬ ডিজিট ভেরিফিকেশন কোড" : "6-digit OTP code"}</label>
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
                  ? isBn ? "অপেক্ষা করুন..." : "Please wait..."
                  : resetStep === 1
                    ? isBn ? "রিসেট কোড পাঠান" : "Send reset code"
                    : resetStep === 2
                      ? isBn ? "OTP যাচাই করুন" : "Verify OTP"
                      : isBn ? "পাসওয়ার্ড আপডেট করুন" : "Update password"}
              </span>
            </button>
          </form>
        )}
      </div>
    </section>
  );
}

import { HeartHandshake, Recycle, ShieldCheck } from "lucide-react";
import { useLang } from "../context/LanguageContext";

// শেয়ারবন্ধনের সামাজিক প্রভাব ও মূল লক্ষ্য সেকশন (About / Mission)
export default function MissionSection() {
  const { lang } = useLang();
  const isBn = lang === "bn";

  return (
    <section className="mission-section" id="about-section">
      <div className="container">
        <div className="mission-card">
          <div className="mission-header">
            <span className="mission-eyebrow">
              {isBn ? "আমাদের লক্ষ্য ও সামাজিক প্রভাব" : "Our Mission & Social Impact"}
            </span>
            <h2 className="section-title">
              {isBn
                ? "অপচয় কমিয়ে প্রয়োজনীয় পণ্য পৌঁছে দেওয়া সবার নাগালে"
                : "Reducing Waste and Expanding Access Across Bangladesh"}
            </h2>
            <p className="section-subtitle" style={{ marginTop: 8 }}>
              {isBn
                ? "শেয়ারবন্ধন একটি সামাজিক কল্যাণমূলক ডিজিটাল প্ল্যাটফর্ম—যেখানে দাতা, ক্রেতা, বিক্রেতা এবং প্রয়োজনী মানুষেরা একসাথে যুক্ত হয়ে ব্যবহারযোগ্য জিনিস পুনর্ব্যবহার, বিনিময় এবং সাশ্রয়ী মূল্যে সংগ্রহ করতে পারেন।"
                : "ShareBondhon connects donors, individuals, verified sellers, and underprivileged communities to donate usable items, exchange essentials, and access affordable second-hand goods through one trusted platform."}
            </p>
          </div>

          <div className="mission-grid">
            <div className="mission-pillar">
              <span className="mission-pillar-icon"><HeartHandshake size={22} /></span>
              <h3>{isBn ? "অনুদান ও সহায়তা নেটওয়ার্ক" : "Donation & Recipient Matching"}</h3>
              <p>
                {isBn
                  ? "ব্যবহারযোগ্য বই, কাপড় ও প্রয়োজনীয় সামগ্রী সঠিক প্রাপকের কাছে পৌঁছে দেওয়ার কাঠামোবদ্ধ ও স্বচ্ছ ব্যবস্থা (শীঘ্রই আসছে)।"
                  : "A structured matching process designed to connect usable donated goods directly with verified individuals and communities in need."}
              </p>
            </div>

            <div className="mission-pillar">
              <span className="mission-pillar-icon"><Recycle size={22} /></span>
              <h3>{isBn ? "সাশ্রয়ী পুনর্ব্যবহার মার্কেট" : "Affordable Second-Hand Marketplace"}</h3>
              <p>
                {isBn
                  ? "নিত্যপ্রয়োজনীয় বই, পোশাক ও শিক্ষার্থী সামগ্রীর ব্যবহারযোগ্য আয়ু বাড়িয়ে জীবনযাত্রার খরচ ও পরিবেশগত অপচয় কমানো।"
                  : "Extend the life of everyday items—books, clothing, and student essentials—lowering living costs and building sustainable habits."}
              </p>
            </div>

            <div className="mission-pillar">
              <span className="mission-pillar-icon"><ShieldCheck size={22} /></span>
              <h3>{isBn ? "নিরাপদ ও আইনসম্মত ওষুধ সেবা" : "Responsible Medicine Access"}</h3>
              <p>
                {isBn
                  ? "লাইসেন্সপ্রাপ্ত ফার্মেসি ও পেশাদার তদারকির মাধ্যমে মেয়াদ-যাচাইকৃত ও নিরাপদ ওষুধের দায়িত্বশীল সরবরাহ নিশ্চিত করা।"
                  : "Supporting essential medicine access strictly through legally compliant channels, batch/expiry checks, and authorized professional oversight."}
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

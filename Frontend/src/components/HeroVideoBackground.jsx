// শেয়ার্ড সিমলেস পিং-পং ব্যাকগ্রাউন্ড ভিডিও লেয়ার (Hero, Help, Donate ব্যানারের জন্য)

export default function HeroVideoBackground() {
  return (
    <div className="hero-video-bg" aria-hidden="true">
      <video
        autoPlay
        loop
        muted
        playsInline
        preload="auto"
        poster="/hero-media/hero-poster.jpg"
        className="hero-bg-video"
      >
        <source src="/hero-media/hero-loop.webm" type="video/webm" />
        <source src="/hero-media/hero-loop.mp4" type="video/mp4" />
      </video>
      <div className="hero-video-scrim" />
    </div>
  );
}

/**
 * ShareBondhon exact brand logo (high-res 2000px source -> crisp alpha-matted
 * LANCZOS-sharpened WebP/PNG assets with zero halos on white & dark footer pill).
 *
 * Props:
 * - variant: "header" (default) | "auth" (larger showcase) | "footer" (white rounded pill)
 */
export default function BrandLogo({ variant = "header" }) {
  if (variant === "footer") {
    return (
      <picture className="sb-logo-pic sb-logo-pic--footer">
        <source srcSet="/brand/sharebondhon-logo-v2-pill.webp" type="image/webp" />
        <img
          src="/brand/sharebondhon-logo-v2-pill.png"
          alt="শেয়ারবন্ধন — ShareBondhon"
          className="sb-logo-img sb-logo-img--footer"
          width="156"
          height="78"
          decoding="async"
        />
      </picture>
    );
  }

  if (variant === "auth") {
    return (
      <picture className="sb-logo-pic sb-logo-pic--auth">
        <source srcSet="/brand/sharebondhon-logo-v2-auth.webp" type="image/webp" />
        <img
          src="/brand/sharebondhon-logo-v2-auth.png"
          alt="শেয়ারবন্ধন — ShareBondhon"
          className="sb-logo-img sb-logo-img--auth"
          width="155"
          height="76"
          decoding="async"
        />
      </picture>
    );
  }

  return (
    <picture className="sb-logo-pic sb-logo-pic--header">
      <source
        srcSet="/brand/sharebondhon-logo-v2-header.webp 1x, /brand/sharebondhon-logo-v2-transparent.webp 2x"
        type="image/webp"
      />
      <img
        src="/brand/sharebondhon-logo-v2-header.png"
        srcSet="/brand/sharebondhon-logo-v2-header.png 1x, /brand/sharebondhon-logo-v2-transparent.png 2x"
        alt="শেয়ারবন্ধন — ShareBondhon"
        className="sb-logo-img sb-logo-img--header"
        width="114"
        height="56"
        loading="eager"
        decoding="async"
        fetchPriority="high"
      />
    </picture>
  );
}

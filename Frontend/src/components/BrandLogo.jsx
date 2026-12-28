/**
 * ShareBondhon exact brand logo (v3 gradient artwork -> crisp alpha-matted
 * LANCZOS-sharpened WebP/PNG assets with zero halos on white & dark footer pill).
 *
 * Props:
 * - variant: "header" (default) | "auth" (larger showcase) | "footer" (white rounded pill)
 */
export default function BrandLogo({ variant = "header" }) {
  if (variant === "footer") {
    return (
      <picture className="sb-logo-pic sb-logo-pic--footer">
        <source srcSet="/brand/sharebondhon-logo-v3-pill.webp" type="image/webp" />
        <img
          src="/brand/sharebondhon-logo-v3-pill.png"
          alt="শেয়ারবন্ধন — ShareBondhon"
          className="sb-logo-img sb-logo-img--footer"
          width="138"
          height="74"
          decoding="async"
        />
      </picture>
    );
  }

  if (variant === "auth") {
    return (
      <picture className="sb-logo-pic sb-logo-pic--auth">
        <source srcSet="/brand/sharebondhon-logo-v3-auth.webp" type="image/webp" />
        <img
          src="/brand/sharebondhon-logo-v3-auth.png"
          alt="শেয়ারবন্ধন — ShareBondhon"
          className="sb-logo-img sb-logo-img--auth"
          width="157"
          height="76"
          decoding="async"
        />
      </picture>
    );
  }

  return (
    <picture className="sb-logo-pic sb-logo-pic--header">
      <source
        srcSet="/brand/sharebondhon-logo-v3-header.webp 1x, /brand/sharebondhon-logo-v3-transparent.webp 2x"
        type="image/webp"
      />
      <img
        src="/brand/sharebondhon-logo-v3-header.png"
        srcSet="/brand/sharebondhon-logo-v3-header.png 1x, /brand/sharebondhon-logo-v3-transparent.png 2x"
        alt="শেয়ারবন্ধন — ShareBondhon"
        className="sb-logo-img sb-logo-img--header"
        width="111"
        height="54"
        loading="eager"
        decoding="async"
        fetchPriority="high"
      />
    </picture>
  );
}

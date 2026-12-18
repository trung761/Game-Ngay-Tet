/**
 * Header bảo mật cho mọi trang.
 * CSP chỉ cho tải script/style từ chính trang này và chỉ cho kết nối tới Supabase của project
 * (lấy từ NEXT_PUBLIC_SUPABASE_URL), nên script lạ hoặc gửi dữ liệu ra ngoài sẽ bị trình duyệt chặn.
 */
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
const supabaseWs = supabaseUrl.replace(/^http/, "ws");
const isDev = process.env.NODE_ENV !== "production";

const csp = [
  "default-src 'self'",
  // Next.js chèn script inline để khởi động trang; bản dev cần thêm eval để hot reload.
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "media-src 'self' data: blob:",
  `connect-src 'self' ${supabaseUrl} ${supabaseWs}${isDev ? " ws: http://localhost:*" : ""}`.trim(),
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  ...(isDev ? [] : ["upgrade-insecure-requests"]),
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
  // Lắc điện thoại cần cảm biến chuyển động; các quyền khác tắt hết.
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), payment=(), usb=(), accelerometer=(self), gyroscope=(self)",
  },
];

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      // API không bao giờ được cache (dữ liệu riêng của từng người).
      // Trừ /api/tts: file đọc to chỉ phụ thuộc URL, route tự đặt Cache-Control để CDN lưu lại.
      { source: "/api/:path((?!tts$).*)", headers: [{ key: "Cache-Control", value: "no-store" }] },
    ];
  },
};
export default nextConfig;

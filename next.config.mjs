const dev = process.env.NODE_ENV === "development";
const policy = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'" + (dev ? " 'unsafe-eval'" : ""),
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "connect-src 'self'" + (dev ? " ws:" : ""),
  "frame-src 'self'",
  "frame-ancestors 'self'",
  "form-action 'self'",
  "base-uri 'self'",
].join("; ");
export default {
  poweredByHeader: false,
  headers: async () => [
    {
      source: "/:path*",
      headers: [
        { key: "Content-Security-Policy", value: policy },
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "X-Frame-Options", value: "SAMEORIGIN" },
        // Yalnız HTTPS üzerinden gelince etkilidir.
        {
          key: "Strict-Transport-Security",
          value: "max-age=31536000",
        },
        // Ders projesi arama motorlarında görünmez.
        { key: "X-Robots-Tag", value: "noindex, nofollow" },
        { key: "Referrer-Policy", value: "no-referrer" },
        {
          key: "Permissions-Policy",
          value: "camera=(), microphone=(), geolocation=()",
        },
      ],
    },
  ],
  outputFileTracingIncludes: { "/api": ["./belgeler/**/*"] },
  devIndicators: false,
  outputFileTracingRoot: process.cwd(),
  serverExternalPackages: [
    "better-sqlite3-multiple-ciphers",
    "pdfjs-dist",
    "@napi-rs/canvas",
    "nodemailer",
    "tesseract.js",
    "web-push",
    "pg",
  ],
  experimental: { proxyClientMaxBodySize: "32mb" },
};

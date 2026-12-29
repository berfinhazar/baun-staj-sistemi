export default {
  outputFileTracingIncludes: { "/api": ["./belgeler/**/*"] },
  devIndicators: false,
  outputFileTracingRoot: process.cwd(),
  serverExternalPackages: [
    "pdfjs-dist",
    "@napi-rs/canvas",
    "nodemailer",
    "tesseract.js",
    "web-push",
  ],
  experimental: { proxyClientMaxBodySize: "32mb" },
};

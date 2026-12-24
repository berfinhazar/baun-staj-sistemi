export default {
  outputFileTracingIncludes: { "/api": ["./belgeler/**/*"] },
  devIndicators: false,
  outputFileTracingRoot: process.cwd(),
  serverExternalPackages: ["pdfjs-dist", "@napi-rs/canvas", "nodemailer"],
  experimental: { proxyClientMaxBodySize: "32mb" },
};

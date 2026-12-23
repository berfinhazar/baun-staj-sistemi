export default {
  devIndicators: false,
  outputFileTracingRoot: process.cwd(),
  serverExternalPackages: ["pdfjs-dist", "@napi-rs/canvas", "nodemailer"],
  experimental: { proxyClientMaxBodySize: "32mb" },
};

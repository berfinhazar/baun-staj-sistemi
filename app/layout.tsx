import "@fontsource-variable/source-serif-4";
import "@fontsource-variable/ibm-plex-sans";
import "./style.css";
import "./portal.css";
import "./board.css";
export const metadata = {
  icons: { icon: "/baun.png" },
  manifest: "/manifest.webmanifest",
  appleWebApp: { title: "Staj Merkezi", capable: true },
  title: "Staj Merkezi · Öğrenci ve Komisyon",
  description: "Başvurudan değerlendirmeye staj işlemleri",
};
export const viewport = { themeColor: "#002f53" };
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="tr">
      <body>{children}</body>
    </html>
  );
}

import "@fontsource-variable/source-serif-4";
import "@fontsource-variable/ibm-plex-sans";
import "./style.css";
import "./portal.css";
export const metadata = {
  icons: { icon: "/baun.png" },
  title: "Staj Merkezi · Öğrenci ve Komisyon",
  description: "Başvurudan değerlendirmeye staj işlemleri",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="tr">
      <body>{children}</body>
    </html>
  );
}

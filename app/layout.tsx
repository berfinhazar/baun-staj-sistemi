import "./style.css";
export const metadata = {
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

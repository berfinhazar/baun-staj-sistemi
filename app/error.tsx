"use client";
import { useEffect } from "react";
// Beklenmeyen ekran hatasında ziyaretçiye çıkış yolu gösterir.
export default function Failure({ error }: { error: unknown }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <main style={{ maxWidth: 520, margin: "18vh auto", padding: 24 }}>
      <h1>Sayfa açılamadı</h1>
      <p>Kayıtlarınız duruyor. Sayfayı yenileyip tekrar deneyin.</p>
      <button onClick={() => location.assign("/")}>Ana sayfayı aç</button>
    </main>
  );
}

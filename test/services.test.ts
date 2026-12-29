import test from "node:test";
import assert from "node:assert/strict";
process.env.STAJ_DB = ":memory:";
process.env.STAJ_DEMO = "1";
const { retrieve } = await import("../lib/services");
test("Kapsam dışında, takvim, kaynak ve benzer soru", () => {
  assert.match(retrieve("IMEI nedir?"), /Lütfen stajla ilgili bir soru sorun/);
  assert.match(retrieve("Staj kaç iş günü sürer?"), /20 iş günü/);
  assert.match(
    retrieve("2026 stajına en erken ne zaman başlayabilirim?"),
    /2026-07-16/,
  );
  assert.match(retrieve("Ücretli staj için hangi belgeler gerekli?"), /EK-2/i);
  assert.equal(retrieve("Staj uçakta yapılır mı?"), "");
  assert.match(
    retrieve("Staj için konaklama desteği veriliyor mu?", [
      ["Staj için konaklama desteği veriliyor mu", "Bölüme danışın."],
    ]),
    /Komisyon/,
  );
});
test("Akademik takvim değişiklikleri sessizce kabul edilmez", async () => {
  const { checkIndex } = await import("../lib/academic");
  const link =
    '<a href="https://baunwebapi.balikesir.edu.tr/uploads/1787731251412.pdf"><b>2026-2027 Eğitim-Öğretim Yılı Akademik Takvimi</b></a>';
  assert.equal(checkIndex(link), "known");
  assert.equal(
    checkIndex(
      link +
        link.replace("2026-2027", "2027-2028").replace("1787731251412", "222"),
    ),
    "changed",
  );
  assert.equal(checkIndex(link.replace("1787731251412", "123")), "changed");
  assert.equal(checkIndex("<p>Bakım</p>"), "offline");
});

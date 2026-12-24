import test from "node:test";
import assert from "node:assert/strict";
process.env.STAJ_DB = ":memory:";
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

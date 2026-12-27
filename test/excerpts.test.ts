import assert from "node:assert/strict";
import test from "node:test";
import { excerpts } from "../lib/excerpts";
test("20 günlük defterin ilk ve son sayfaları, tekrar ve eksikler", () => {
  const pages = Array.from(
    { length: 20 },
    (_, i) => i + 1 + ". Gün: Görev " + (i + 1),
  );
  const result = excerpts(pages);
  assert.equal(result.notes.length, 15);
  assert.match(result.notes[0], /s\. 1 · 1\. gün/);
  assert.match(result.notes.at(-1)!, /s\. 20 · 20\. gün/);
  assert.equal(result.flags.length, 0);
  const partial = excerpts([pages[0], pages[0], ""]);
  assert.match(partial.flags.join(" "), /aynı.*okunamadı.*bulunamayan/);
  assert.throws(() => excerpts(["", ""]));
});

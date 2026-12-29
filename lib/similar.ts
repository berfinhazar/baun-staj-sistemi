import { plain } from "./form";
// Aynı şeyi soran bekleyen soruları bulur. Sunucu ve ekran aynı ölçüyü kullanır.
const skip = new Set(
  "acaba bana ben benim bir biz bu da de gibi hangi hocam icin ile kac mi mu musunuz ne nasil nedir neden olur peki staj staji stajda stajimi ve veya var yok".split(
    " ",
  ),
);
const stems = (s: string) =>
  new Set(
    plain(s)
      .replace(/[^a-z0-9 ]/g, " ")
      .split(/\s+/)
      .filter((w) => w.length > 1 && !skip.has(w))
      .map((w) => w.slice(0, 5)),
  );
export function similarity(a: string, b: string) {
  const x = stems(a),
    y = stems(b);
  if (!x.size || !y.size) return 0;
  const both = [...x].filter((w) => y.has(w)).length;
  return both < 2 && Math.max(x.size, y.size) > 1
    ? 0
    : both / (x.size + y.size - both);
}
export const similar = (a: string, b: string) => similarity(a, b) >= 0.5;

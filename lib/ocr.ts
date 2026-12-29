import path from "node:path";
import { createCanvas, loadImage } from "@napi-rs/canvas";
import { plain, type Run } from "./form";
// Taranmış formu sunucuda okur. Belge dışarı gönderilmez, ekran kartı gerekmez.
type Worker = Awaited<
  ReturnType<(typeof import("tesseract.js"))["createWorker"]>
>;
let shared: Promise<Worker> | undefined;
let queue: Promise<unknown> = Promise.resolve();
async function worker() {
  shared ??= import("tesseract.js").then(({ createWorker }) =>
    createWorker("tur", 1, {
      langPath: path.join(
        process.cwd(),
        "node_modules/@tesseract.js-data/tur/4.0.0_best_int",
      ),
      cacheMethod: "none",
    }),
  );
  shared.catch(() => (shared = undefined));
  return shared;
}
const pageWidth = 595;
type Bitmap = { data: Uint8ClampedArray; width: number; height: number };
const shade = (d: Uint8ClampedArray, i: number) =>
  (d[i] * 3 + d[i + 1] * 6 + d[i + 2]) / 10;
// Satır yoğunluğunun en keskin olduğu açı sayfanın eğimidir.
function skew({ data, width, height }: Bitmap) {
  const dots: [number, number][] = [];
  for (let y = 0; y < height; y += 2)
    for (let x = 0; x < width; x += 3)
      if (shade(data, (y * width + x) * 4) < 110) dots.push([x, y]);
  let best = 0,
    top = 0;
  for (let step = -30; step <= 30; step++) {
    const angle = (step * Math.PI) / 1800;
    const rows = new Uint32Array(height + 200);
    for (const [x, y] of dots) {
      const r = Math.round(y - (x - width / 2) * Math.tan(angle)) + 100;
      if (r >= 0 && r < rows.length) rows[r]++;
    }
    const score = rows.reduce((v, n) => v + n * n, 0);
    if (score > top) {
      top = score;
      best = angle;
    }
  }
  return best;
}
// Tablo çizgileri ve gri etiket zemini silinir, yazılar kalır.
function withoutLines({ data, width, height }: Bitmap, out: Uint8ClampedArray) {
  const dark = new Uint8Array(width * height);
  for (let i = 0; i < dark.length; i++) {
    const v = shade(data, i * 4);
    dark[i] = Number(v < 150);
    const tone = v > 165 ? 255 : v;
    out.set([tone, tone, tone, 255], i * 4);
  }
  const wipe = (x: number, y: number) => {
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) {
        const i = ((y + dy) * width + x + dx) * 4;
        if (i >= 0 && i < out.length) out[i] = out[i + 1] = out[i + 2] = 255;
      }
  };
  const sweep = (outer: number, inner: number, min: number, flip: boolean) => {
    for (let a = 0; a < outer; a++)
      for (let b = 0, from = 0; b <= inner; b++) {
        const on =
          b < inner && dark[flip ? b * width + a : a * width + b] === 1;
        if (on) continue;
        if (b - from >= min)
          for (let c = from; c < b; c++) flip ? wipe(a, c) : wipe(c, a);
        from = b + 1;
      }
  };
  sweep(height, width, 90, false);
  sweep(width, height, 48, true);
  return out;
}
export async function stop() {
  await (await shared)?.terminate();
  shared = undefined;
}
// Az bellekli sunucuda her sayfadan sonra yer açılır, iş bitince okuyucu kapanır.
const lean = process.env.STAJ_LIVE === "1";
let idle: NodeJS.Timeout | undefined;
let collect: (() => void) | undefined;
async function tidy() {
  if (!lean) return;
  if (!collect) {
    const [v8, vm] = await Promise.all([import("node:v8"), import("node:vm")]);
    v8.setFlagsFromString("--expose-gc");
    collect = vm.runInNewContext("gc") as () => void;
  }
  collect();
  clearTimeout(idle);
  idle = setTimeout(() => {
    queue = queue.then(stop, stop);
  }, 30000);
  idle.unref();
}
export async function scan(jpeg: Buffer) {
  await tidy();
  const image = await loadImage(jpeg);
  const width = 1650,
    height = Math.round((image.height / image.width) * width);
  if (height > 3600 || height < 1200) throw Error("Sayfa oranı");
  const canvas = createCanvas(width, height),
    ctx = canvas.getContext("2d");
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(image, 0, 0, width, height);
  const angle = skew(ctx.getImageData(0, 0, width, height));
  if (Math.abs(angle) > 0.0005) {
    ctx.fillRect(0, 0, width, height);
    ctx.save();
    ctx.translate(width / 2, height / 2);
    ctx.rotate(-angle);
    ctx.drawImage(image, -width / 2, -height / 2, width, height);
    ctx.restore();
  }
  const page = ctx.getImageData(0, 0, width, height);
  // Kullanılmayan tuvalin belleği hemen geri verilir.
  canvas.width = canvas.height = 1;
  const clean = createCanvas(width, height);
  const pixels = clean.getContext("2d").createImageData(width, height);
  const ruled = withoutLines(page, pixels.data);
  clean.getContext("2d").putImageData(pixels, 0, 0);
  const task = queue.then(async () => {
    const w = await worker();
    const png = clean.toBuffer("image/png");
    collect?.();
    return w.recognize(png, {}, { blocks: true });
  });
  queue = task.catch(() => {});
  const { data } = await task;
  const k = pageWidth / width;
  const runs: (Run & { sure: number })[] = [];
  for (const block of data.blocks || [])
    for (const p of block.paragraphs)
      for (const line of p.lines)
        for (const word of line.words)
          runs.push({
            s: word.text,
            x: word.bbox.x0 * k,
            y: line.bbox.y1 * k,
            w: (word.bbox.x1 - word.bbox.x0) * k,
            sure: word.confidence,
          });
  return { runs, page, ruled, clean, scale: 1 / k };
}
// Küçük bir alanı büyütüp yalnız beklenen karakterlerle yeniden okur.
export async function peek(
  page: Awaited<ReturnType<typeof scan>>,
  [x0, y0, x1, y1]: [number, number, number, number],
  letters: string,
  zoom = 2,
) {
  const k = page.scale,
    w = Math.round((x1 - x0) * k),
    h = Math.round((y1 - y0) * k);
  const crop = createCanvas(w * zoom + 80, h * zoom + 80),
    ctx = crop.getContext("2d");
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, crop.width, crop.height);
  ctx.drawImage(
    page.clean,
    Math.round(x0 * k),
    Math.round(y0 * k),
    w,
    h,
    40,
    40,
    w * zoom,
    h * zoom,
  );
  const task = queue.then(async () => {
    const reader = await worker();
    const mode = (p: string, only: string) =>
      reader.setParameters({
        tessedit_pageseg_mode: p as never,
        tessedit_char_whitelist: only,
      });
    await mode("7", letters);
    try {
      return (await reader.recognize(crop.toBuffer("image/png"))).data.text;
    } finally {
      await mode("3", "");
    }
  });
  queue = task.catch(() => {});
  return (await task).trim();
}

// Verilen alandaki koyu iz miktarı (pt²). Çizgiler ve etiketler sayılmaz.
export function ink(
  page: Awaited<ReturnType<typeof scan>>,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  skip: number[][] = [],
) {
  const k = page.scale,
    { width, height } = page.page;
  let n = 0;
  for (let y = Math.max(0, y0 * k) | 0; y < Math.min(height, y1 * k); y++)
    for (let x = Math.max(0, x0 * k) | 0; x < Math.min(width, x1 * k); x++) {
      if (shade(page.ruled, (y * width + x) * 4) > 150) continue;
      if (
        skip.some(
          (s) => x > s[0] * k && y > s[1] * k && x < s[2] * k && y < s[3] * k,
        )
      )
        continue;
      n++;
    }
  return n / (k * k);
}
// Kutuda etiket dışında iz olup olmadığını ölçer. Islaklık kararı vermez.
export function traces(
  page: Awaited<ReturnType<typeof scan>>,
  runs: Run[],
): { box: number; student: number } | null {
  const seal = runs.find((r) => /^imza ?\/ ?ka/.test(plain(r.s)));
  const approval = runs.find((r) => /^ogrencinin onayi/.test(plain(r.s)));
  const committee = runs.find((r) => /bolum staj/.test(plain(r.s)));
  const date = runs.find(
    (r) =>
      approval && r.y > approval.y && r.x < 120 && /^tarih/.test(plain(r.s)),
  );
  const employer = runs.find((r) => /^isveren veya/.test(plain(r.s)));
  if (!approval || !committee || !date || !employer) return null;
  const area = (...box: [number, number, number, number, number[][]]) =>
    ink(page, ...box);
  const y = seal?.y ?? employer.y + 44,
    x = seal?.x ?? 384;
  const mark = runs.find(
    (r) =>
      /^imza ?:/.test(plain(r.s)) &&
      Math.abs(r.y - date.y) < 5 &&
      r.x < committee.x - 10,
  );
  const signX = mark?.x ?? 191;
  return {
    box: area(x - 2, employer.y + 17, 556, approval.y - 14, [
      [x - 4, y - 13, x + 52, y + 4],
    ]),
    student: area(date.x + 100, date.y - 20, committee.x - 9, date.y + 2, [
      [signX - 4, date.y - 11, signX + 28, date.y + 4],
    ]),
  };
}

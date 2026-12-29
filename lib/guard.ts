import { inflate } from "node:zlib";
import { promisify } from "node:util";
// Küçük görünüp açılınca belleği dolduran dosyaları işlemeden önce ayırır.
const unpack = promisify(inflate);
const MB = 1024 * 1024;
async function size(data: Buffer, most: number) {
  try {
    return (await unpack(data, { maxOutputLength: most, finishFlush: 2 }))
      .length;
  } catch (e) {
    return (e as { code?: string }).code === "ERR_BUFFER_TOO_LARGE"
      ? Infinity
      : 0;
  }
}
async function pdf(data: Buffer) {
  let total = 0;
  for (let at = 0; ;) {
    const mark = data.indexOf("stream", at);
    if (mark < 0) return true;
    let from = mark + 6;
    if (data[from] === 13) from++;
    if (data[from] === 10) from++;
    const end = data.indexOf("endstream", from);
    const to = end < 0 ? data.length : end;
    at = end < 0 ? data.length : end + 9;
    const head = data.toString("latin1", Math.max(0, mark - 2000), mark);
    const dict = head
      .slice(head.lastIndexOf(" obj") + 1)
      .replace(/#([0-9a-f]{2})/gi, (_, h) =>
        String.fromCharCode(parseInt(h, 16)),
      );
    const layers = dict.match(/\/(FlateDecode|Fl)\b/g)?.length || 0;
    // İç içe sıkıştırma bilinen belge programlarında kullanılmaz.
    if (layers > 1) return false;
    if (!layers && data[from] !== 0x78) continue;
    const body = data.subarray(from, to);
    if (/\/Subtype\s*\/Image/.test(dict)) {
      // zlib en çok yaklaşık 1032 kat açılır. Küçük görsel tehlikesizdir.
      if (
        body.length * 1032 > 150 * MB &&
        (await size(body, 150 * MB)) > 150 * MB
      )
        return false;
    } else {
      total += await size(body, 40 * MB);
      if (total > 120 * MB) return false;
    }
  }
}
function jpeg(data: Buffer) {
  for (let i = 2; i + 9 < data.length;) {
    if (data[i] !== 255) return false;
    const kind = data[i + 1];
    if (kind === 255) {
      i++;
      continue;
    }
    if (kind >= 0xc0 && kind <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(kind))
      return data.readUInt16BE(i + 5) * data.readUInt16BE(i + 7) <= 60_000_000;
    i += 2 + data.readUInt16BE(i + 2);
  }
  return false;
}
export const harmless = async (data: Buffer, ext: string) =>
  ext === "pdf" ? pdf(data) : /^jpe?g$/.test(ext) ? jpeg(data) : true;

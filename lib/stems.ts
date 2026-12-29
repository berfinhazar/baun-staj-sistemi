export const plainText = (s: string) =>
  s
    .toLocaleLowerCase("tr")
    .replace(/ı/g, "i")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[^a-z0-9 ]/g, " ");
export const stem = (s: string) => plainText(s).split(/\s+/).filter(Boolean);
export const factStop = new Set(
  "acaba ama bana ben benim bir biz bu da daha de diye en gibi hangi hem her hocam icin ile kac ki mi mu musunuz ne nasil nedir neden o olan olarak oldu olur peki sey simdi su var ve veya ya yani yok zaman miyim muyum misin gerek gerekir gerekli lazim yapabilir yapmak yapar yapilir olabilir staj staji stajda stajimi stajin stajim staja stajyer edebilir ediyor istiyorum".split(
    " ",
  ),
);

import assert from "node:assert/strict";
import test from "node:test";
process.env.STAJ_DB = ":memory:";
process.env.STAJ_DEMO = "1";
process.env.OPENAI_API_KEY = "";
const { ready, all, one } = await import("../lib/db");
const { chatReply, review, grounded } = await import("../lib/chat");
const { catalog, documentParts } = await import("../lib/catalog");
const { factAnswer } = await import("../lib/assistant");
const { work, uploadBy } = await import("../lib/rules");
const { faq, official } = await import("../lib/shared");
await ready;
test("Öğrenci sohbetinde bağlam, komisyon onayı ve düzeltme", async () => {
  const a = await chatReply("Ücretli staj için hangi belgeler gerekli?", 2, "");
  assert.match(a.answer, /EK-2/);
  const b = await chatReply("Peki ücretsiz?", 2, a.thread);
  assert.equal(b.thread, a.thread);
  assert.doesNotMatch(b.answer, /EK-2/);
  assert.notEqual((await chatReply("Merhaba", 3, a.thread)).thread, a.thread);
  const q = all("SELECT id FROM questions WHERE owner=2 ORDER BY id");
  const first = Number(q[0].id),
    second = Number(q[1].id);
  assert.ok(review(first, "confirm", "", false, "0"));
  assert.equal(review(first, "wrong", "", false, "0"), false);
  assert.ok(review(second, "wrong", "", false, "0"));
  assert.equal(
    one("SELECT answer FROM questions WHERE id=?", second)?.answer,
    "",
  );
  assert.ok(review(second, "edit", "Örnek düzeltme", false, "1"));
  assert.equal(
    one("SELECT original FROM questions WHERE id=?", second)?.original,
    b.answer,
  );
  assert.equal(
    one("SELECT status FROM questions WHERE id=?", second)?.status,
    "corrected",
  );
  const notes = all("SELECT message FROM notes WHERE owner=2")
    .map((n) => n.message)
    .join(" ");
  assert.match(notes, /doğruladı/);
  assert.match(notes, /yanlış olarak/);
  assert.match(notes, /güncelledi/);
  assert.doesNotMatch(
    (await chatReply("Peki ücretsiz?", 3, "")).answer,
    /Örnek düzeltme/,
  );
});
test("OpenAI isteği sınırlı, kimlik ve dosya iletimi yok", async () => {
  process.env.OPENAI_API_KEY = "unit-test-only";
  let calls = 0;
  const answer = await grounded(
    "Staj defterini nasıl hazırlayayım?",
    "",
    [],
    async (url, opts) => {
      calls++;
      assert.equal(url, "https://api.openai.com/v1/responses");
      const body = JSON.parse(String(opts?.body));
      assert.equal(body.max_output_tokens, 560);
      assert.equal(body.reasoning.effort, "none");
      assert.equal(body.store, false);
      assert.ok(JSON.parse(body.input).kaynak.length <= 6);
      return Response.json({
        status: "completed",
        output: [
          {
            type: "message",
            content: [{ type: "output_text", text: "1 Defterinizi tarayın." }],
          },
        ],
      });
    },
  );
  assert.match(answer, /Defterinizi/);
  assert.equal(calls, 1);
  assert.equal(
    await grounded("Staj 12345678901", "", [], async () => {
      calls++;
      return Response.json({});
    }),
    "",
  );
  assert.equal(calls, 1);
  process.env.OPENAI_API_KEY = "";
});
test("SSS on resmî indirmenin tamamına bağlı", () => {
  const linked = faq.flatMap(([, a]) => documentParts(a).map((p) => p.id));
  for (const doc of catalog) assert.ok(linked.includes(doc.id), doc.title);
});
test("Kısa sorularda kaynak aranır, belirsiz soru açıklığa kavuşturulur", async () => {
  const a = await chatReply("Defter", 2, "");
  assert.match(
    (await chatReply("Peki ne zaman?", 2, a.thread)).answer,
    /bitiş tarihinden/,
  );
  assert.match((await chatReply("Kaç gün?", 0, "")).answer, /20 iş günü/);
  assert.match(
    (await chatReply("SGK nereden kontrol edilir?", 0, "")).answer,
    /e-Devlet/,
  );
  assert.match((await chatReply("Nasıl?", 2, "")).answer, /Hangi işlem/);
  for (const q of [
    "Konaklama sağlanıyor mu?",
    "Futbol kulübünde staj yapabilir miyim?",
    "Hava durumu nedeniyle işe gidemezsem izin alabilir miyim?",
  ]) {
    assert.match((await chatReply(q, 2, "")).answer, /komisyona da ilettim/);
  }
  assert.match(
    (await chatReply("Bugün hava durumu nasıl?", 2, "")).answer,
    /Lütfen stajla ilgili bir soru sorun/,
  );
});
test("Adım adım anlatım, yazım hataları ve iki teslim yöntemi", async () => {
  const answer = (
    await chatReply(
      "İlk kez yaz stajı yapıcam ücretli olcak hangı evrakları hazırlıcam ne zaman vermem lazım?",
      0,
      "",
    )
  ).answer;
  assert.match(answer, /EK-2/);
  assert.match(answer, /20 takvim günü/);
  const delivery = (
    await chatReply(
      "defterimi ve sicil fişimi aynı yere mi yüklücem nasıl teslim etmem lazım",
      0,
      "",
    )
  ).answer;
  assert.match(delivery, /PDF/);
  assert.match(delivery, /elden/);
});
test("Hazır yanıtta da model kaynakları birleştirir, aynı sohbeti hatırlar ve yanlış sayıları reddeder", async () => {
  const original = globalThis.fetch;
  process.env.OPENAI_API_KEY = "unit-test-only";
  try {
    let calls = 0;
    globalThis.fetch = async (_, opts) => {
      const input = JSON.parse(JSON.parse(String(opts?.body)).input);
      calls++;
      if (calls === 1) assert.equal(input.onceki, "");
      else assert.match(input.onceki, /adım adım/i);
      const index = (phrase: string) =>
        input.kaynak.findIndex((s: string) => s.includes(phrase)) + 1;
      const a = index("Ücretli staj için"),
        b = index("EK-1 md. 21");
      const text =
        calls === 1
          ? a + "," + b + "\nEK-2 ekleyin.\n\n• En az 20 gün önce yükleyin."
          : "1\n999 gün önce verin.";
      return Response.json({
        status: "completed",
        output: [{ type: "message", content: [{ type: "output_text", text }] }],
      });
    };
    const first = await chatReply(
      "Ücretli staj başvurusu için hangi belgeler gerekli? Adım adım anlat",
      2,
      "",
    );
    assert.match(first.answer, /Kaynak · Rehber 1, EK-1 md. 21/);
    const next = await chatReply("Ücretsiz olursa?", 2, first.thread);
    assert.doesNotMatch(next.answer, /999|EK-2/);
    assert.equal(calls, 2);
  } finally {
    globalThis.fetch = original;
    process.env.OPENAI_API_KEY = "";
  }
});
test("Başvuru süresi geçtiğinde yıl sormaz ve kabul garantisi vermez", async () => {
  const a = await chatReply(
    "benim staj yapacağım yer belgelerimi göndermedi ama son staj baivuru tarihi geçti",
    2,
    "",
  );
  assert.match(a.answer, /İşyerinden/);
  const b = await chatReply(
    "yani demek istediğim baivuru tatrihi geçti ama ben nasıl baivururum",
    2,
    a.thread,
  );
  for (const reply of [
    a,
    b,
    await chatReply("2026 başvuru süresini kaçırdım, nasıl başvururum?", 0, ""),
    await chatReply("Peki ne yapabilirim?", 2, a.thread),
  ]) {
    assert.match(reply.answer, /geç başvuru kabul/);
    assert.match(reply.answer, /komisyonuna/);
    assert.doesNotMatch(reply.answer, /Hangi yaz dönemi|ilk iş günü/);
  }
  const c = await chatReply("Staja en erken ne zaman başlayabilirim?", 2, "");
  assert.match(c.answer, /Hangi yaz dönemi/);
  assert.match((await chatReply("2026", 2, c.thread)).answer, /2026-07-16/);
});
test("Konu değiştiğinde öğrenci ve misafir staja yönlendirilir, komisyona kayıt açılmaz", async () => {
  const start = await chatReply("Staj defteri", 2, "");
  const count = () => one("SELECT count(*) n FROM notes WHERE owner=1")?.n;
  const before = count();
  for (const owner of [0, 2])
    for (const q of [
      "Bana film öner",
      "2+2 kaç?",
      "Menemen nasıl yapılır?",
      "Dolar kaç TL?",
      "Yarın hava nasıl?",
    ]) {
      const reply = await chatReply(q, owner, start.thread);
      assert.equal(reply.answer, "Lütfen stajla ilgili bir soru sorun.");
    }
  assert.equal(count(), before);
  assert.equal(
    one(
      "SELECT status FROM questions WHERE thread=? ORDER BY id DESC LIMIT 1",
      start.thread,
    )?.status,
    "outside",
  );
  assert.notEqual(
    (await chatReply("Futbol kulübünde staj yapabilir miyim?", 2, "")).answer,
    "Lütfen stajla ilgili bir soru sorun.",
  );
});
test("Misafir takip sorusu önceki konuyu kullanır, veritabanına yazılmaz", async () => {
  const count = () => one("SELECT COUNT(*) n FROM questions")?.n;
  const n = count();
  const result = await chatReply(
    "Peki ücretsiz?",
    0,
    "",
    "Ücretli staj için hangi belgeler gerekli?",
  );
  assert.match(result.answer, /EK-3/);
  assert.doesNotMatch(result.answer, /EK-2/);
  assert.equal(count(), n);
});
test("Adı veya firması geçen soru OpenAI'ye gitmez", async () => {
  const real = globalThis.fetch;
  process.env.OPENAI_API_KEY = "unit-test-only";
  let sent = "";
  globalThis.fetch = (async (_: unknown, init?: RequestInit) => {
    sent += String(init?.body);
    return new Response("{}", { status: 500 });
  }) as typeof fetch;
  try {
    await chatReply("Pera firmasında defteri nasıl hazırlayayım?", 2, "");
    await chatReply("Ben Deniz, defteri nasıl hazırlayayım?", 2, "");
    assert.equal(sent, "");
    await chatReply("Staj defterini nasıl hazırlayayım acaba?", 2, "");
    assert.match(sent, /defterini/);
    assert.doesNotMatch(sent, /Deniz|Pera|2023137/);
  } finally {
    globalThis.fetch = real;
    process.env.OPENAI_API_KEY = "";
  }
});
test("Kesin yanıt yoksa en yakın kaynak verilir, soru yine komisyona gider", async () => {
  const holiday = await chatReply(
    "staj yapacaım aralıkta 15 temmuz var, bir gğn fazladan staj yapmam mı gerekiyor",
    2,
    "",
  );
  assert.match(holiday.answer, /toplam yine 20 iş günüdür/);
  const last = () =>
    one("SELECT answer,status,origin FROM questions ORDER BY id DESC")!;
  assert.equal(last().status, "open");
  const near = await chatReply(
    "Staj yerimi staja başladıktan sonra değiştirebilir miyim?",
    2,
    "",
  );
  assert.match(near.answer, /kesin yanıtını kaynaklarda bulamadım/);
  assert.match(near.answer, /komisyona yazın/);
  assert.match(near.answer, /komisyona da ilettim/);
  assert.equal(last().status, "pending");
  // Komisyon yalnız bilgiyi onaylar, iletildi cümlesi kayda girmez.
  assert.doesNotMatch(String(last().answer), /ilettim/);
  const none = await chatReply("İş yerinde kahve makinesi olur mu?", 2, "");
  assert.match(none.answer, /komisyona/i);
  assert.match(
    (await chatReply("Hastalanırsam stajım ne olur?", 0, "")).answer,
    /komisyona bildirin/,
  );
});

test("Bölüm staj sistemindeki resmî yanıtlar verilir", () => {
  for (const [q, want] of [
    [
      "Fiziksel defteri elden getirmem gerekiyor mu?",
      /yalnız komisyon isterse/,
    ],
    [
      "Sicil fişi zarfına kaşe şart mı, imza yeter mi?",
      /yalnız imza yeterli değildir/,
    ],
    ["Erasmus stajı zorunlu staj yerine geçer mi?", /^Evet/],
    ["Camscanner logosu sorun olur mu?", /sorun olmaz/],
    ["Belgeleri fotoğraf çeksem olur mu?", /fark etmez/],
    ["Sadece stajım kaldı, ne zaman yapabilirim?", /yıl boyunca/],
    ["Haftada iki gün staj yapabilir miyim?", /en az üç gün/],
    ["Rapor aldım ne yapmalıyım?", /mfstaj/],
    ["Yaz stajı başvurusu en son ne zaman?", /16\.07\.2027/],
    ["28 Ekim iş günü mü?", /tam iş günü/],
    ["Cumartesi çalışmak için onay gerekiyor mu?", /onay almanız gerekmez/],
    ["Kamu kurumunda EK-2 gerekli mi?", /gerekmez/],
  ] as [string, RegExp][])
    assert.match(factAnswer(q), want, q);
  assert.equal(factAnswer("Denetim raporu nedir?"), "");
  assert.equal(work("2026-10-28", false), 1);
  assert.equal(uploadBy("2027-08-16"), "2027-07-16");
  assert.equal(uploadBy("2027-07-05"), "2027-06-15");
});

test("Asistan bölümün 8 sorusunu ve benzerlerini aynı bilgiyle yanıtlar", async () => {
  assert.equal(official.length, 8);
  for (const [q, a] of official)
    assert.ok((await chatReply(q, 0, "")).answer.startsWith(a), q);
  // Öğrenci aynı şeyi başka sözcüklerle sorar.
  const alike: [string, number][] = [
    ["staj defterini nasıl teslim edeceğim", 0],
    ["defter teslimi zorunlu mu", 0],
    ["zarfa sadece imza atılsa olur mu", 1],
    ["sicil fişi zarfına kaşe basmadılar sorun olur mu", 1],
    ["erasmusla gittiğim staj sayılıyor mu", 2],
    ["yurt dışında erasmus stajı yapsam zorunlu staja sayılır mı", 2],
    ["camscanner yazısı çıkıyor belgede sorun olur mu", 3],
    ["tarama programının filigranı var kabul edilir mi", 3],
    ["telefonla fotoğraf çekip belgeyi yüklesem olur mu", 4],
    ["belgeleri tarayıcıdan mı geçirmem lazım", 4],
    ["sadece stajım kaldı mezun olmak için ne zaman yapabilirim", 5],
    ["bütün derslerimi verdim tek stajım kaldı", 5],
    ["zarfı öğrenci işlerine mi mühürleteceğim", 6],
    ["zarfı kim mühürlüyor", 6],
    ["haftanın iki günü boşum dönem içi staj olur mu", 7],
    ["haftada 2 gün staja gitsem kabul edilir mi", 7],
  ];
  const wrong = [];
  for (const [q, i] of alike) {
    const got = (await chatReply(q, 0, "")).answer;
    if (!got.startsWith(official[i][1])) wrong.push([q, got.slice(0, 90)]);
  }
  assert.deepEqual(wrong, []);
  assert.match(
    (await chatReply("defteri çıktı alıp elden vermem lazım mı", 0, "")).answer,
    /^Hayır, defteri elden/,
  );
});

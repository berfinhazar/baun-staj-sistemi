import { factStop, stem } from "./stems";
// Staj yönergesi ve el kitabından alınan bilgiler.
// Kaynakların çeliştiği yerde docs/09-kural-farklari.md içindeki karar yazılır.
// Üçüncü alan, öğrencinin kullanabileceği başka sözcüklerdir.
export type Source = [
  title: string,
  text: string,
  words: string,
  source: string,
];
export const sources: Source[] = [
  [
    "Staj yerinin uygunluk koşulları",
    "İş yerinde yazılım veya donanım alanında Bilgisayar Mühendisliği faaliyeti yürütülmeli. Ayrıca bilgisayar ya da yazılım mühendisi veya bu alanda çalışan başka branştan bir sorumlu mühendis bulunmalı. Sorumlu mühendisin olmadığı yerde staj yapılamaz. Yerin uygun olup olmadığına staj komisyonu karar verir.",
    "isyeri is yerinde firma sirket sirketi kurum kurumda kulubunde belediye banka fabrika okulda kamu ozel nerede hangi yerde kabul edilir uygun mu muhendis sorumlu yazilim donanim teknik servis ajans startup babamin abimin akraba tanidik yaninda kendi",
    "Staj el kitabı, İşyeri Bulma",
  ],
  [
    "Staj yerini kim bulur",
    "Staj yerini öğrenci bulur, sorumluluk öğrencidedir. Fakülte, olanakları ölçüsünde isteyen öğrencileri yönlendirebilir. Bölümün her yıl belirlediği kontenjan içinde laboratuvarlarda da staj yaptırılabilir.",
    "bulamadim bulamiyorum bulmak ayarlar okul universite yardimci olur mu laboratuvar kontenjan lab fakulte yonlendirme",
    "Staj yönergesi md. 7/a, Staj el kitabı",
  ],
  [
    "Toplam zorunlu staj süresi",
    "Bilgisayar Mühendisliği öğrencileri 20’şer iş günlük iki staj yapar, toplam 40 iş günüdür. Yaz stajı başvurusu tam 20 iş günü olmalıdır.",
    "kac staj iki ikinci birinci 40 gun tek seferde birlestir birlikte arka arkaya ust uste bolerek uzun",
    "Staj el kitabı, Yönerge md. 5, EK-1 md. 26",
  ],
  [
    "Gönüllü staj",
    "Bölümde gönüllü staj olanağı bulunmaz. Yalnız zorunlu staj yapılır.",
    "gonullu istege bagli fazladan ekstra ucuncu",
    "Staj el kitabı, Genel Bilgilendirme",
  ],
  [
    "Hangi sınıfta staj yapılır",
    "En uygun zaman ilk staj için 2. sınıfın, ikinci staj için 3. sınıfın sonundaki yaz dönemidir. Şartlar sağlanırsa 4. sınıftan sonra da yapılabilir. Yönergeye göre en erken, eğitime başlanan yılın bahar yarıyılı sınavları bittikten sonra staj yapılabilir.",
    "kacinci sinif birinci 1 2 3 4 sinifta sinifin sinifim hazirlik erken alttan",
    "Staj el kitabı, Yönerge md. 4",
  ],
  [
    "Yaz okulu, ders ve sınav sırasında staj",
    "Yaz okuluna katılan öğrenci yaz okulu süresince, bütün öğrenciler de sınav ve ders döneminde staj yapamaz. Devam zorunluluğu olan dersi bulunmayan öğrenci, sınav takvimi dışında ve bölümün belirlediği tarihlerde dönem içinde staj yapabilir.",
    "yazokulu ders alirken alttan dersim var final butunleme vize ayni anda cakisma cakisir",
    "Staj yönergesi md. 6",
  ],
  [
    "Dönem içinde staj",
    "Güz ve bahar döneminde haftada en az üç gün staj yapılabilir, cumartesi de dahil olabilir. Staj günlerinde devam zorunluluğu olan ders bulunmamalıdır. Dönem içi stajda EK-1A kullanılır. Bu sistem yalnız yaz stajı başvurularını alır.",
    "guz bahar okul varken haftada uc gun kisin subat yariyil tatili somestr",
    "Staj el kitabı, Genel Bilgilendirme",
  ],
  [
    "Mezun durumundaki öğrencinin stajı",
    "Bütün derslerini geçmiş ve yalnız stajı kalmış öğrenci yıl boyunca staj yapabilir. Yalnız devam zorunluluğu olmayan FF’li dersi kalan öğrenci, sınav takvimleri dışında staj yapabilir. Mezun durumundaki öğrenci defterini staj biter bitmez verip hızlı değerlendirme isteyebilir.",
    "mezuniyet mezun olacagim uzatma uzattim son sinif ff tek ders butun dersler bitti diploma acil hizli",
    "Staj el kitabı, Genel Bilgilendirme",
  ],
  [
    "Pazartesi başlama ve tatil günleri",
    "Staj pazartesi başlar, başka gün için gerekçe yazılır. Pazar günleri ve resmî tatiller staj süresinden sayılmaz. Cumartesi, iş yeri çalışıyorsa ve formda seçildiyse sayılır, ek onay gerekmez.",
    "sali carsamba persembe cuma haftanin ortasinda bayram resmi tatil arife pazar hafta sonu gunu baslamak",
    "Staj el kitabı, Yönerge md. 5/a, EK-1 md. 13",
  ],
  [
    "Stajın arasına resmî tatil gelmesi",
    "Tatil günü iş günü sayılmaz, ayrıca fazladan staj yapmanız gerekmez. Toplam yine 20 iş günüdür. Hafta içine gelen her tatil günü için bitiş tarihi bir iş günü ileri kayar. 15 Temmuz, 30 Ağustos, 29 Ekim ve dinî bayramlar tatildir. Arife ve 28 Ekim gibi yarım günler tam iş günü sayılır. Bitiş tarihini staj planlayıcıdan hesaplayabilirsiniz.",
    "15 temmuz 30 agustos 29 ekim 28 ekim bayram kurban ramazan tatil arada araya fazladan bir gun daha eklemek uzar telafi",
    "EK-1 md. 26, Yönerge md. 5/a",
  ],
  [
    "Staja gidilmeyen gün, izin ve devamsızlık",
    "Rapor aldıysanız aynı gün komisyona bildirin ve raporu mfstaj@balikesir.edu.tr adresine gönderin. Onaylı rapordaki iş günleri sayılmaz, sonradan tamamlanır. Yönergede ayrı bir izin hakkı yazmaz. Staj tam 20 iş günü olmalı ve öğrenci iş yerinin yasal ve idari kurallarına uymalıdır. İş yeri, devam durumunu staj sicil fişinde değerlendirir. Gelemeyeceğiniz günü iş yeri sorumlusuna önceden bildirin.",
    "hasta hastalandim rapor raporlu saglik gelemedim gidemedim gidemezsem gitmezsem izinli izin alabilir devamsizlik gec kalirsam mazeret hastalik eksik gun telafi hava kar",
    "Bölüm staj sistemi, kurallar, Yönerge md. 5 ve 7/c",
  ],
  [
    "Staj sigortası ve SGK girişi",
    "Kaza sigortası işlemlerini fakülte yapar. Staja 3 gün kala e-Devlet’te 4A İşe Giriş Çıkış Bildirimi bölümünden belgenizi kontrol edin. Belge yoksa hemen komisyona ulaşın. SGK girişi olmadan staja başlanamaz.",
    "kim yapar odeyecek oder prim okul firma sigortali saglik bagkur kaza is kazasi edevlet bildirge gorunmuyor",
    "Staj el kitabı, SGK, Yönerge md. 7/b",
  ],
  [
    "Yurt dışında staj",
    "Yurt dışı stajı yurt içi stajla aynı hükümlere tabidir. Erasmus stajı da zorunlu stajdan sayılır. Gitmeden önce staj komisyonuna bilgi verip onay alın. Defter ve sicil fişi aynı şekilde teslim edilir. Fakültenin kaza sigortası yurt dışında uygulanmaz ve SGK girişi istenmez.",
    "yurtdisi erasmus almanya avrupa ulke yabanci work travel",
    "Bölüm staj sistemi, soru-cevap, Yönerge md. 5/b",
  ],
  [
    "Uzaktan veya çevrim içi staj",
    "Yönergede uzaktan stajı düzenleyen bir madde yok. El kitabı yalnız video anlatımında çevrim içi stajdan söz eder. Uzaktan çalışmanın kabul edilip edilmeyeceğine komisyon karar verir, başvurmadan önce onay alın.",
    "online evden remote hibrit cevrimici home office freelance uzak",
    "Staj el kitabı, Vlog, Yönerge md. 7/a",
  ],
  [
    "Staj defteri nasıl doldurulur",
    "Her staj günü için en az bir sayfa yazın. Yazı 12 punto Arial, Calibri, Tahoma veya Times New Roman olmalı. Fotoğraf, ekran görüntüsü ve kod ekleyebilirsiniz. Her sayfayı iş yeri sorumlusuna imzalatıp kaşeletin.",
    "yazilir elle bilgisayarda punto font yazi tipi sayfa kac sayfa resim gorsel kod gunluk ne yazacagim icerik kase imzasi kim imzalar",
    "Staj el kitabı, Staj Sicil Fişi ve Staj Defteri",
  ],
  [
    "Staj defterini teslim etme",
    "Staj bittikten sonra defterin tamamını eksiksiz ve okunaklı tarayıp tek PDF olarak panelinizden yükleyin. Fiziksel defter yalnız istenirse verilir. Son gün, stajı izleyen yarıyılın 30. günüdür. Geciken defter yönergeye göre kabul edilmez. Mühürlü sicil zarfını ayrıca elden verin.",
    "teslim edilir nasil verilir nereye verecegim gec gecikti gecikirse unuttum son gun iki stajin defteri",
    "Staj yönergesi md. 7/d, Bölüm staj sistemi, soru-cevap",
  ],
  [
    "Staj sicil fişi",
    "Sicil fişini staj sonunda iş yeri doldurup onaylar. Zarf kapatılır, kapandığı yere iş yeri kaşe ya da mühür vurur. Yalnız imza yetmez, öğrenci işleri mühürlemez. Zarf komisyona elden verilir, iş yeri postayla da gönderebilir. Defter teslim edilmeden sicil fişi kabul edilmez. İş yeri cumartesi çalışıyorsa bu durum fişte belirtilir.",
    "zarf muhur kapali acik acildi posta kargo kim doldurur firma doldurmadi degerlendirme puan kaybettim",
    "Staj yönergesi md. 7/c, Bölüm staj sistemi, soru-cevap",
  ],
  [
    "Staj tanıtım videosu (vlog)",
    "En az 10 dakikalık bir video istenir. Stajın ilk, orta ve son gününden bölümler olmalı ve iş yerinin izin verdiği şekilde çekilmeli. Videoyu YouTube gibi bir yere yükleyip bağlantısını ve kare kodunu defterin son sayfasına ekleyin.",
    "vlog video cekmek youtube kare kod qr zorunlu dakika cekim izin vermiyor",
    "Staj el kitabı, Vlog",
  ],
  [
    "OBS’ye staj girişi",
    "Sigorta belgeniz oluştuktan sonra OBS’nin staj bölümüne staj bilgilerinizi girin. OBS’deki onayın gecikmesi staj yapmanıza engel değildir, onay stajdan sonra da verilebilir.",
    "obs onaylanmadi gorunmuyor sisteme girmek danisman onayi",
    "Staj el kitabı, OBS",
  ],
  [
    "Staj onayı gelmedi",
    "Başvurunuzun durumu panelinizde görünür. Stajın başlamasına 10 gün kala onay gelmediyse hemen staj komisyonuna ulaşın. Onay olmadan staja başlamayın.",
    "onay bekliyorum cevap gelmedi ne kadar surer kac gunde onaylanir beklerken baslayabilir",
    "Staj el kitabı, Evrak",
  ],
  [
    "Staj yerini veya tarihini değiştirme",
    "Tarih değişikliğini veya vazgeçmeyi stajdan en az 5 gün önce dilekçeyle fakülteye bildirin (mfstaj@balikesir.edu.tr). Onaydan sonra iş yeri değiştirmeyi düzenleyen ayrı bir madde yok. Onay ve sigorta girişi, formda yazan iş yeri ve tarihler için yapılır. Değişiklikten önce komisyona yazın, onay almadan yeni yerde başlamayın.",
    "degistirmek degistirebilir baska firmaya gecmek birakmak ayrilmak iptal vazgectim ertelemek tarih degisikligi yarida kesmek isten cikarildim iflas kapandi",
    "EK-1 öğrencinin onayı, Yönerge md. 7/a ve 7/b",
  ],
  [
    "Stajın denetlenmesi",
    "Bölümün Denetleme Kurulu gerektiğinde iş yerinde denetim yapar ve stajın yönergeye uygun olup olmadığını bildirir. Komisyon bu rapora göre karar verir.",
    "denetim denetleme kontrole hoca gelir mi arar mi isyerini arayacak",
    "Staj yönergesi md. 7/ç",
  ],
  [
    "Stajın kabulü, reddi ve tekrarı",
    "Komisyon stajı kabul veya ret olarak değerlendirir. Eski sistemde kabul edilen Staj I için yeniden başvurulmaz, Staj II başvurusunda belirtilir. Bir bölümünü reddedip yalnız o bölümün tekrarını isteyebilir. Bu tekrar için 10 günlük en az süre aranmaz.",
    "gecersiz sayilir reddedilirse kabul edilmezse kalirsam kaldim tekrar yeniden eksik gun tamamlamak basarisiz",
    "Staj yönergesi md. 7/g",
  ],
  [
    "Staj sonucunun açıklanması ve itiraz",
    "Sonuçlar, defterin teslim edildiği yarıyılın sonu sınavlarından en geç 15 gün önce açıklanır. Sonuca, ilan tarihinden başlayarak 5 iş günü içinde dilekçeyle itiraz edilir. İtirazı panelinizden de iletebilirsiniz.",
    "ne zaman aciklanir belli olur degerlendirilir itiraz dilekce sonuc not notlar",
    "Staj yönergesi md. 7/ğ",
  ],
  [
    "Yatay ve dikey geçişte eski staj",
    "Yatay veya dikey geçişle gelen öğrencinin önceki stajının nasıl sayılacağını bölüm belirler. Önceki staj belgelerinizle komisyona başvurun.",
    "dgs muafiyet muaf saydirmak saydirabilir eski okul onceki on lisans calisiyorum is deneyimi",
    "Staj yönergesi md. 7/g",
  ],
  [
    "Usulsüzlük ve sahte belge",
    "Belgelerde veya defterde tahrifat yapan ya da staj yapmadan defter düzenleyen öğrenci hakkında disiplin soruşturması açılır.",
    "sahte ceza kopya yapmadan disiplin gitmeden gosterme naylon",
    "Staj yönergesi md. 7/h",
  ],
  [
    "Stajda ücret, yemek, yol ve konaklama",
    "Yönerge ücret, yemek, yol veya konaklama için bir hak tanımlamaz. Bunlar iş yeriyle aranızda belirlenir. Ücret alacaksanız ve iş yeri devlet katkısı isteyecekse EK-2 belgesini de ekleyin, kamu kurumunda EK-2 gerekmez. Staj bitince EK-2’yi ve ücret dekontunu mfstaj@balikesir.edu.tr adresine gönderin.",
    "para maas asgari odemek zorunda yemek yol servis konaklama saglaniyor kalacak yurt barinma masraf harcirah",
    "Başvuru rehberi, EK-2",
  ],
  [
    "İş yerinde çalışma saati ve kurallar",
    "Yönerge günlük çalışma saatini belirtmez. Öğrenci, iş yerinin yasal ve idari kurallarına uyar.",
    "mesai saat kacta baslar yari zamanli part time gunluk kac saat giyim giymek giymeliyim kiyafet ogle fazla mesai",
    "Staj yönergesi md. 7/c",
  ],
  [
    "Staj komisyonu ve iletişim",
    "Staj işlemlerini, bir öğretim üyesi başkanlığında en az iki öğretim elemanından oluşan Bölüm Staj Komisyonu yürütür. Kurallar ve başvurular için sorunuzu buradan yazın. Sigorta, tarih değişikliği, rapor ve EK-2 için mfstaj@balikesir.edu.tr adresine yazın. Bölümün telefonu 0266 612 14 00.",
    "kim hoca hocaya ulasmak iletisim komisyon baskani uyeleri telefon eposta mail adres danisman",
    "Staj yönergesi md. 7/e, Bölüm staj sistemi, iletişim",
  ],
  [
    "Staj belgelerinde kaşe ve imza",
    "EK-1 formunu önce öğrenci doldurur, ardından iş yeri kendi bölümünü doldurup kaşeler ve imzalar. Öğrenci ve iş yeri imzası zorunludur, imzalar ıslak olmalıdır. Belgeyi tarayıcıyla ya da telefonla okunaklı şekilde tarayabilirsiniz. Uygulama logosu okumayı engellemiyorsa sorun olmaz.",
    "eimza elektronik dijital imza islak kasesi yok kase olmazsa yetkili tarayici fotograf cekip telefonla",
    "Staj el kitabı, Evrak, EK-1 md. 19–22",
  ],
];
const bag = (s: string) =>
  new Set(
    stem(s)
      .filter((w) => !factStop.has(w))
      .map((w) => w.slice(0, 5)),
  );
const index = sources.map(([title, text, words]) => ({
  title: bag(title + " " + words),
  body: bag(text),
}));
const weight = (w: string) => {
  const n = index.filter((d) => d.title.has(w) || d.body.has(w)).length;
  return n ? Math.log(1 + index.length / n) : 0;
};
// Soruya en yakın kaynağı bulur. Yakın kaynak yoksa boş döner.
export function closest(q: string, previous = "") {
  const ask = [...bag(q)];
  // “Peki kaç gün?” gibi kısa sorularda önceki soru da aranır.
  const past = ask.length < 2 ? [...bag(previous)] : [];
  const ranked = sources
    .map(([title, text, , source], i) => {
      const hit = (w: string) =>
        weight(w) *
        (index[i].title.has(w) ? 1 : index[i].body.has(w) ? 0.6 : 0);
      const score =
        ask.reduce((n, w) => n + hit(w), 0) +
        past.reduce((n, w) => n + hit(w) * 0.5, 0);
      return { title, text, source, score };
    })
    .sort((a, b) => b.score - a.score);
  const [first] = ranked;
  return first.score >= 1.8 ? first : null;
}

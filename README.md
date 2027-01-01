# BAÜN · Yaz Stajı Merkezi

İleri İnternet Programlama final projesi. Öğrenciler hesap açıp başvurur, komisyon belgeleri denetler ve stajı sonuçlandırır.
**Canlı site: https://baunstaj.onrender.com**

> **İlk giriş 5 dakika sürebilir.** Site ücretsiz sunucuda çalışır ve kullanılmadığında uyur. Sayfa açılana kadar bekleyin, sonrasında normal hızda çalışır.

1. **Giriş yap** sayfasını açın.
2. **Komisyon başkanı koduyla gir** düğmesine basıp kodu yazın. Kod hocaya ayrıca iletilir.
3. Kodsuz denemek için aynı sayfanın sağındaki **Hoca olarak gir** düğmesine basın. Kurgu kayıtlar açılır.

![Ana sayfa](docs/merkez.png)

| Nasıl denenir               | Nereden                                                                                                                                                                  |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Parolasız, kurgu kayıtlarla | Giriş yap sayfasının sağındaki **Hoca olarak gir** ve **Öğrenci olarak gir** düğmeleri. Doğrudan adresi [baunstaj-demo.onrender.com](https://baunstaj-demo.onrender.com) |
| Öğrenci hesabıyla           | **Kayıt ol**. Doğrulama kodu e-postayla gelir.                                                                                                                           |
| Komisyon başkanı olarak     | **Komisyon başkanı koduyla gir**. Kod depoda yazmaz.                                                                                                                     |

Taranmış belge okuma birkaç dakika sürebilir. Kurgu olmayan belge veya kişisel bilgi yüklemeyin.

Bu bir ders projesidir, üniversitenin resmî sitesi değildir. Gerçek öğrenci verisiyle açmadan önce [gerçek kullanım](docs/11-gercek-kullanim.md) sayfasındaki adımları tamamlayın.

## Neler yapar

- **Başvuru:** EK-1, EK-3 ve ücretlide EK-2 yüklenir. EK-1, [25 denetim kuralına](docs/04-denetim.md) göre kontrol edilir. Hatalı belge gerekçesiyle geri döner, öğrenci düzeltir ya da itiraz eder.
- **Komisyon:** Onay, toplu EK-3 Excel’i ve staj bürosuna gönderim, imzalı belgenin öğrenciye iletilmesi.
- **Staj sonu:** Defter özeti, sayfa belirterek iade, sicil fişi arşivi, son onay ve danışman tablosu.
- **Staj asistanı:** Yönerge, el kitabı, akademik takvim ve onaylı yanıtlardan cevap verir. Bulamazsa en yakın bilgiyi gösterir ve soruyu komisyona iletir. Konu dışı soruyu kapatır.
- **Bildirim:** Site içi ve e-posta. Bot anahtarı girilirse Telegram, ana ekrana eklenirse telefon bildirimi.
- **Güvenlik ve KVKK:** Şifreli veritabanı, belge erişim kaydı, veri kopyası ve silme. Belgeler bulut yapay zekâsına gönderilmez.

[Görüşmedeki istekler ve uygulamadaki karşılıkları](docs/08-transkript.md)

## Bilgisayarda çalıştırma

Node 22.13+ veya 24 ve npm gerekir. Ollama isteğe bağlıdır. İki ayrı çalışma biçimi vardır. Uygulama [bu adreste](http://127.0.0.1:3100) açılır ve yalnız aynı bilgisayardan görünür. Aynı anda tek sunucu çalıştırın.

**Örnek kayıtlarla**

```sh
npm ci
npm run demo
```

| Hesap            | E-posta               | Parola    |
| ---------------- | --------------------- | --------- |
| Öğrenci          | ogrenci1@example.test | Demo-1    |
| Komisyon başkanı | hoca@example.test     | Demo-hoca |
| Komisyon üyesi   | uye@example.test      | Demo-uye  |

Diğer öğrenciler için 1 yerine 2–15 kullanılır. Kayıtlar ayrı bir `demo.sqlite` dosyasındadır. Bu hesaplar yalnız `npm run demo` ile çalışır.

**Gerçek hesaplarla ve demo alanıyla**

```sh
npm ci
npm run build
npm start
```

Sayfayı ilk açtığınızda terminalde sekiz haneli bir **ilk kurulum kodu** yazar. Giriş yap sayfasında bu kodla komisyon başkanı hesabını açın. Öğrenciler **kayıt ol** bağlantısıyla kendi hesabını açar. Komisyon üyelerini başkan, Ayarlar → Hesaplar bölümünden ekler.

`npm start` yanında ayrı bir **demo alanı** da açar (3101 portu). Giriş sayfasındaki **Hoca olarak gir** ve **Öğrenci olarak gir** düğmeleri parola istemeden oraya götürür. Demo alanı ayrı süreçtir, `demo-alani.sqlite` dosyasını kullanır, gerçek kayıtlara ulaşamaz, dışarıya ileti veya model çağrısı göndermez. Örnekleri 24 saatte bir ya da düğmeyle sıfırlanır. `STAJ_DEMO_SITE=0` ile kapatılır. Kapı değiştirmek için `PORT` verin, demo bir sonraki kapıda açılır.

## Ayrıntılı inceleme yolu

1. Belge merkezinden resmî staj yönergesini indirin. Tarih hesaplayıcıda 03.08.2026 ve 20 gün için 28.08.2026 sonucunu gösterin. Cumartesiyi açınca tarih 25.08.2026 olur.
2. Öğrenci hesabında yeni başvuru açın. Örnek firma ve aynı tarihleri girin. Ücretli seçiminde Ek-2 de gerekir. İki onayı işaretleyin. Eğitim senaryosunda imzasız formu seçin. Madde 22 gerekçesini görün. İtiraz edebilir veya düzeltip örnek başvuruyla yeniden gönderebilirsiniz.
3. Gerçek okumayı göstermek için eğitim seçimini kapatın. Formdaki **Denemek için sentetik belgeler** bölümünden taranmış EK-1 ve doldurulmuş EK-3’ü indirip Öğrenci 1 hesabıyla, 05.07.2027 – 02.08.2027 tarihleriyle yükleyin. İmzası eksik tarama madde 22’den döner. İmzalı tarama komisyona gider. Bu adım Ollama olmadan çalışır.
4. Başkan listede öğrenciye tıklayınca ön kontrolü, formu ve karar düğmelerini görür. Bağımsız değerlendirme için **Ayarlar → Araştırma modu** açılır. Bu modda iki üye ayrı oturumlarda aynı belgenin 25 maddesini değerlendirir. İkinci oylamadan sonra karşılaştırmayı açın. Başkan başvuruyu onaylar veya gerekçe girerek geri yollar.
5. Liste başındaki kutuyla onaylıları seçip resmî EK-3 düzenindeki tek Excel’i indirin. İlk veri setinde toplu işlem için 10 onaylı kayıt hazırdır. Posta ayarsızsa açıkça işaretli simülasyonu kullanın. Sonra taranmış onay belgesini yükleyin.
6. Öğrenci 1'in önceden tamamlanmış tarihli başvurusuna, başvuru formundaki sentetik belgelerden indirdiğiniz taranmış defteri yükleyin. Başkan veya üye hesabında özeti çıkarın. Sistem eksik günü, kopya sayfayı ve kaşesiz sayfayı gösterir. Sayfa belirterek iade edebilir, yeni dosya geldiğinde kabul edebilirsiniz. Mühürlü zarf teslimini kaydedin. Sicil fişini yükleyince amirin beş notu okunur. İsterseniz stajın bir bölümünü reddedip öğrencinin itirazını gösterin. Önce **Stajı onayla**, ardından **Danışman tablosuna aktar** düğmesine basın.
7. Danışman bağlantısını açın. Yalnızca tamamlanan stajlar görünür. Bağlantı 24 saat geçerlidir ve panelden kapatılabilir. OBS not girişi danışmana aittir.
8. Asistana “Madde 21 nedir?”, “2026 stajına en erken ne zaman başlayabilirim?”, “IMEI nedir?” ve yeni bir staj sorusu sorun. Oturumdaki öğrencinin yanıtsız sorusu komisyona gider. Hoca Yazışmalar bölümünde yanıtlayabilir, doğrulayabilir, yanlış işaretleyebilir veya düzeltebilir. Öğrenci Sohbetler ve Bildirimler bölümünden sonucu izler.

## Yapılandırma

Taranmış form önce bu bilgisayarda Tesseract ile okunur, kaşe ve imza kutularında iz aranır. Belge dışarı gönderilmez. Ollama açıksa görsel model de kullanılır. OLLAMA_URL ile kurum içi başka bir sunucu veya kurumun onayladığı bir GPU hizmeti, OLLAMA_MODEL ile başka bir model seçilebilir. Bilgisayarda doldurulmuş ama taranmamış PDF ve DOCX, ıslak imza ve kaşe maddelerinden döner. Başvuru belgeleri en çok 5 MB, defter PDF'i 25 MB olabilir. Uzun defterler ikişer sayfa işlenir. Özet ve şüpheler komisyonun doğrulayacağı önerilerdir. Model sorununda başvuru manuel incelemeye geçer.

İsteğe bağlı sunucu ayarları için .env.local değerleri aşağıdadır. Değerler boşsa dış gönderim kapalıdır.

```dotenv
STAJ_KEY=
STAJ_KEY_FILE=
OPENAI_API_KEY=
OPENAI_MODEL=gpt-6-luna
SMTP_URL=
MAIL_FROM=
BREVO_API_KEY=
TELEGRAM_BOT_TOKEN=
OLLAMA_URL=
OLLAMA_MODEL=
PUSH_CONTACT=
```

E-posta hesabı en kolay Ayarlar → E-posta gönderimi bölümünden bağlanır ve `SMTP_URL` değerinin yerine geçer. SMTP kapıları kapalı sunucularda `BREVO_API_KEY` kullanılır. `MAIL_FROM` Brevo’da doğrulanmış olmalıdır. Excel’in staj bürosuna gitmesi için başkan Ayarlar sayfasında büro adresini de yazar. Telegram için kullanıcı Ayarlar'da kanal seçer, üretilen /start mesajını özel bot sohbetine gönderir ve eşleştirir. Bot güncelleme yönteminin getUpdates ile uyumlu olması gerekir. Bildirimler dışarıya yalnız sonuç cümlesini yollar, kişisel ayrıntı içermez. Büro eki açık gönderim eylemiyle iletilir.

## Doğrulama

```sh
npm test
npm run build
npm run test:flow
TEST_MODEL=1 npm run test:flow
node test/accounts.mjs
node --import tsx test/outcome.mjs
node test/demo.mjs
```

Akış testi ayrı geçici veritabanıyla 33219 portunda çalışır. Dış bildirimleri kapatır. Görsel denetim testi için Ollama açık olmalıdır. Chrome kuruluysa çalışan yerel uygulamaya karşı `node test/ui.mjs` ile ekranları yenileyebilirsiniz.

## Dosyalar

- [Gerçek kullanım](docs/11-gercek-kullanim.md), [Eksik taraması](docs/10-eksik-taramasi.md), [Kural farkları ve kararlar](docs/09-kural-farklari.md), [Kapsam](docs/01-kapsam.md), [mimari ve bütçe](docs/02-mimari.md), [çalışma planı](docs/03-plan.md), [kural eşlemesi](docs/04-denetim.md)
- [Orijinal kuralların yerel görünümü](docs/denetim.html), [kural motoru](lib/rules.ts), [yerel model](lib/vision.ts), [veritabanı](lib/db.ts), [asistan ve bildirimler](lib/services.ts)
- [Masaüstü](docs/merkez.png), [mobil](docs/mobil.png), [öğrenci](docs/ogrenci.png), [komisyon](docs/komisyon.png)

## Güvenlik

- **Yetki:** Her işlem ve her dosya indirme sunucuda denetlenir. Öğrenci yalnız kendi başvurusunu, belgelerini ve sohbetlerini görür. Belgelerin herkese açık adresi yoktur.
- **Parola ve oturum:** Parolalar tuzlu scrypt özetiyle, oturum ve danışman bağlantısı anahtarları SHA-256 özetiyle saklanır. Art arda 8 hatalı denemeden sonra giriş 15 dakika kapanır.
- **Hesap:** E-posta doğrulanmadan giriş açılmaz. Parola e-postaya gelen kodla yenilenir ve açık oturumlar kapanır.
- **Şifreleme:** Kimlik numaraları ve belgeler dahil veritabanının tamamı AES-256 ile şifrelidir. Canlı sitenin kalıcı kopyası da şifreli durur.
- **Karar:** Komisyon bir belgeye bakarken yenisi yüklenirse eski belgeye göre verilen karar kabul edilmez. Kararlar tek işlemde kaydedilir ve geçmişte görünür.
- **Dosya ve form:** Dosyanın türü ve açılmış boyutu işlenmeden ölçülür. Başka siteden gönderilen istekler reddedilir.
- **Bildirim:** E-postalarda kimlik numarası, telefon ve belge bulunmaz. Tek istisna, komisyonun staj bürosuna gönderdiği EK-3 tablosudur. Sigorta girişi için gerekir.
- **KVKK:** Belgeyi kimin açtığı kaydedilir. Öğrenci verisinin kopyasını indirebilir ve silinmesini isteyebilir.

## Sınırlar

Canlı site bir ders projesidir. Render, Neon ve Brevo yurt dışında olduğu için gerçek kimlik bilgisi ve belge yüklenmemelidir. Gerçek kullanımda uygulama üniversitenin sunucusunda çalışmalıdır. Öğrenci numarasının o kişiye ait olduğu otomatik doğrulanmaz, komisyon kontrol eder.

Eğitim örnekleri ve hazır kararlar deneme içindir. [Belge listesi ve sohbet ayarları](docs/06-belgeler-sohbet.md) bu sürümün kullanımını açıklar. Resmî dosyalar bölümün bağlantılarından kontrol edilmeli ve gerektiğinde başkan tarafından yayımlanmalıdır. Yeni yılın tarihlerini başkan **Ayarlar → Akademik takvim** bölümünden girer. Asistan 25 kural, örnek sorular, yönerge bilgileri, [bölüm staj sistemindeki](https://staj.civa.gen.tr/bilgi) soru-cevaplar ve komisyonun kayıtlı yanıtlarında arama yapar. Ek soru arşivi **Ayarlar → Geçmiş soru arşivi** bölümünden XLSX, CSV veya JSON olarak yüklenir.

Saklama süresi Ayarlar’dan değişir, varsayılan 5 yıldır ve bir varsayımdır. Canlı sitede kayıt kodu ve yanıt e-postaları denendi. Gerçek belge, el yazısı, Ollama ile görsel model, Telegram ve telefon bildirimi teslimi denenmedi. Canlı sitede görsel model yoktur. Belgeler OCR ve kurallarla okunur, ıslak imza ve kaşeye komisyon karar verir. WhatsApp bildirimi yoktur. Danışman tablosu uygulama içinde sunulur. Yetkili eşitleme klasörü isteğe bağlıdır.

[Deney sonuçları](docs/05-test-sonuclari.md) dosyasında senaryolar ve sınırlar listelenir. Derlemeden sonra yerel posta denemesi için `node test/mail.mjs` çalıştırılabilir.

## Arayüz ve sohbet geçmişi

[Arayüz ve sohbet geçmişi](docs/07-arayuz.md)

# BAÜN · Yaz Stajı Merkezi

İleri İnternet Programlama final prototipi. Eğitim ortamında sadece sentetik veri kullanın. Gerçek üniversite başvurusu veya resmî karar için kullanılamaz.

[Görüşmedeki istekler, sunum sırası ve kurum ayarları](docs/08-transkript.md)

## Çalıştırma

Bu klasörde bağımlılıklar kuruluysa `npm run dev` komutuyla başlayın. [Yerel uygulama](http://127.0.0.1:3100) yalnız aynı bilgisayardan açılır. Üretim derlemesi hazırlanmışsa `npm start` da kullanılabilir. Aynı anda tek sunucu çalıştırın.

Yeni bir bilgisayarda Node 22.13+ veya 24, npm ve Ollama gerekir. Ollama hizmetini açıp aşağıdaki komutları proje kökünde çalıştırın.

```sh
npm ci
ollama pull qwen3-vl:2b
npm run dev
```

| Hesap | E-posta | Parola |
|---|---|---|
| Öğrenci | ogrenci1@example.test | Demo-1 |
| Komisyon başkanı | hoca@example.test | Demo-hoca |
| İkinci değerlendirici | uye@example.test | Demo-uye |

Diğer öğrenciler için 1 yerine 2–15 kullanılır. İlk açılışta yerel staj.sqlite oluşturulur. Demo parolaları giriş ekranında görünür. İnternete açmayın.

## Sunumda izlenecek yol

1. Belge merkezinden resmî staj yönergesini indirin. Tarih hesaplayıcıda 03.08.2026 ve 20 gün için 28.08.2026 sonucunu gösterin. Cumartesiyi açınca tarih 25.08.2026 olur.
2. Öğrenci hesabında yeni başvuru açın. Örnek firma ve aynı tarihleri girin. Ücretli seçiminde Ek-2 de gerekir. İki onayı işaretleyin. Eğitim senaryosunda imzasız formu seçin. Madde 22 gerekçesini görün. İtiraz edebilir veya düzeltip örnek başvuruyla yeniden gönderebilirsiniz.
3. Gerçek yerel çıkarım için eğitim seçimini kapatın ve örnek PDF ile XLSX yükleyin. Gerçek yükleme günü kullanılır. Geçmiş tarihli örnek madde 21'den kalabilir. Model sonucu eğitim senaryosundan farklı olabilir.
4. İki üye ayrı oturumlarda aynı belgenin 25 maddesini değerlendirir. İkinci oylamadan sonra karşılaştırmayı açın. Başkan başvuruyu onaylar veya gerekçe girerek geri yollar.
5. Onaylıları seçip XLSX indirin. İlk veri setinde toplu işlem için 10 onaylı kayıt hazırdır. Posta ayarsızsa açıkça işaretli simülasyonu kullanın. Sonra taranmış onay belgesini yükleyin.
6. Öğrenci 1'in önceden tamamlanmış tarihli başvurusuna örnek defter yükleyin. Başkan hesabında yerel özet oluşturun. Sayfa belirterek iade edebilir, yeni dosya geldiğinde kabul edebilirsiniz. Mühürlü zarf teslimini kaydedin. İstenirse sicil fişi yükleyin. Önce **Stajı onayla**, ardından **Danışman tablosuna aktar** düğmesine basın.
7. Danışman bağlantısını açın. Yalnızca tamamlanan stajlar görünür. Bağlantı 24 saat geçerlidir ve panelden kapatılabilir. OBS not girişi danışmana aittir.
8. Asistana “Madde 21 nedir?”, “2026 stajına en erken ne zaman başlayabilirim?”, “IMEI nedir?” ve yeni bir staj sorusu sorun. Oturumdaki öğrencinin yanıtsız sorusu komisyona gider. Hoca Yazışmalar bölümünde yanıtlayabilir, doğrulayabilir, yanlış işaretleyebilir veya düzeltebilir. Öğrenci Sohbetler ve Bildirimler bölümünden sonucu izler.

## Yapılandırma

Yerel model yalnız 127.0.0.1 üzerindeki Ollama hizmetini kullanır. Tarama PDF ve JPG için görüntü, DOCX için metin okunur. DOCX'te imza ve kaşe elle kontrol edilir. Başvuru belgeleri en çok 5 MB, defter PDF'i 25 MB olabilir. Uzun defterler ikişer sayfa işlenir. Özet ve şüpheler komisyonun doğrulayacağı önerilerdir. Model sorununda başvuru manuel incelemeye geçer.

İsteğe bağlı sunucu ayarları için .env.local değerleri aşağıdadır. Değerler boşsa dış gönderim kapalıdır. Gerçek kullanıcı verileri veya kurum parolaları kullanmayın.

```dotenv
OPENAI_API_KEY=
OPENAI_MODEL=gpt-6-luna
SMTP_URL=
MAIL_FROM=
TELEGRAM_BOT_TOKEN=
```

SMTP açılırsa başkanın Ayarlar sayfasında büro adresini de değiştirmesi gerekir. Telegram için kullanıcı Ayarlar'da kanal seçer, üretilen /start mesajını özel bot sohbetine gönderir ve eşleştirir. Bot güncelleme yönteminin getUpdates ile uyumlu olması gerekir. Bildirimler dışarıya yalnız genel uyarı yollar. Büro eki açık gönderim eylemiyle iletilir.

## Doğrulama

```sh
npm test
npm run build
npm run test:flow
TEST_MODEL=1 npm run test:flow
```

Akış testi ayrı geçici veritabanıyla 33219 portunda çalışır. Dış bildirimleri kapatır. Görsel denetim testi için Ollama açık olmalıdır. Chrome kuruluysa çalışan yerel uygulamaya karşı `node test/ui.mjs` ile ekranları yenileyebilirsiniz.

## Dosyalar

- [Kapsam](docs/01-kapsam.md), [mimari ve bütçe](docs/02-mimari.md), [çalışma planı](docs/03-plan.md), [kural eşlemesi](docs/04-denetim.md)
- [Orijinal kuralların yerel görünümü](docs/denetim.html), [kural motoru](lib/rules.ts), [yerel model](lib/vision.ts), [veritabanı](lib/db.ts), [asistan ve bildirimler](lib/services.ts)
- [Masaüstü](docs/merkez.png), [mobil](docs/mobil.png), [öğrenci](docs/ogrenci.png), [komisyon](docs/komisyon.png)

## Sınırlar

Eğitim örnekleri ve hazır kararlar sunum içindir. [Belge listesi ve sohbet ayarları](docs/06-belgeler-sohbet.md) bu sürümün kullanımını açıklar. Resmî dosyalar bölümün bağlantılarından kontrol edilmeli ve gerektiğinde başkan tarafından yayımlanmalıdır. Tarih aralığı yalnız sağlanan takvim yıllarıyla sınırlıdır. Asistan 25 kural, örnek sorular, yönerge bilgileri ve komisyonun kayıtlı yanıtlarında arama yapar. Özgün geçmiş soru arşivi paylaşılmamıştır.

Saklama önerisi 30 gündür. Silme talebi komisyona iletilir, otomatik imha yapılmaz. Gerçek kullanım için kimlik altyapısı, erişim ve arşiv politikaları, aktarım şartları, kurum onayı, dış servis testleri ve etiketli taramalar üzerinde başarı ölçümü gerekir. Danışman tablosu uygulama içinde sunulur. Yetkili eşitleme klasörü isteğe bağlıdır.

[Deney sonuçları](docs/05-test-sonuclari.md) dosyasında senaryolar ve sınırlar listelenir. Derlemeden sonra yerel posta denemesi için `node test/mail.mjs` çalıştırılabilir.

## Arayüz ve sohbet geçmişi

[Arayüz ve sohbet geçmişi](docs/07-arayuz.md)

# Eksik taraması · 29 Aralık 2026

Uygulama; toplantı transkripti, staj yönergesi ve güvenlik açısından yeniden incelendi.

## Kapatılanlar

| Bulgu | Düzeltme |
|---|---|
| Birkaç yüz baytlık bozuk bir Excel veya Word dosyası sunucuyu kilitleyebiliyordu | Dosya okuma doğrusal süreye indirildi (`lib/xml.ts`) |
| Parola sınırsız denenebiliyordu | 8 hatalı denemeden sonra 15 dakika kilit |
| “Eğitim senaryosu” seçilince gerçek formda EK-3 kontrolü atlanıyordu | Muafiyet yalnız hazır eğitim formunda geçerli |
| Güvenlik başlıkları yoktu, oturum çerezi HTTPS’e bağlı değildi | İçerik politikası, çerçeve ve tür koruması eklendi. HTTPS’te çerez `Secure` olur |
| Komisyonda kimin hangi belgeyi açtığı bilinmiyordu | Ayarlar’da belge erişim kaydı |
| Bir öğrenci sınırsız soru göndererek komisyonu doldurabiliyordu | Saatte 30 soru |
| Veritabanı dosyasını bilgisayardaki diğer kullanıcılar okuyabiliyordu | Yalnız uygulama kullanıcısı okur |
| Yönerge md. 4, 5 ve 7 koşulları görünmüyordu | Komisyon; ilk yıl, cumartesi onayı, çakışan staj, 60 gün ve sigorta süresi için uyarı görür |
| Demo parolaları giriş ekranında yazıyordu, parola değişmiyordu | Kayıt, giriş, parola değiştirme ve yenileme. Demo hesaplar yalnız `npm run demo` ile çalışır |
| Silme talebi yalnız iletiliyordu | Öğrenci onaysız hesabını hemen siler. Onaylı kayıtta komisyon 30 gün içinde karar verir. Süresi dolan kayıtlar seçilip silinir |
| Veritabanı ve yedek şifresizdi | Dosyanın tamamı AES-256 ile şifreli. `npm run backup` şifreli kopya alır |
| Stajın bir bölümü reddedilemiyordu (md. 7/g, ğ) | Kabul edilen gün, gerekçe ve beş iş günü içinde itiraz |
| Yurt dışı stajı da büroya gidiyordu (md. 5/b) | Onay belgesi doğrudan yüklenir, kayıt büro tablosuna girmez |
| Taranmış defter Ollama olmadan özetlenmiyordu | Yerel OCR; eksik gün, kopya sayfa ve kaşesiz sayfa uyarısı |
| Sicil fişi yalnız arşivleniyordu | Beş not okunur, numara ve tarih karşılaştırılır |
| Yalnız başkan karar veriyordu (md. 7/e) | Üye de karar verir, geçmişte kararı verenin adı görünür |
| Denetleme kurulu raporu yoktu (md. 7/ç) | Komisyon rapor ekler. Son rapor olumsuzken staj onaylanmaz |

İkinci inceleme, aynı gün:

| Bulgu | Düzeltme |
|---|---|
| Masada biriken 50–60 sicil fişi tek tek yükleniyordu | Çok sayfalı tarama tek seferde yüklenir. Numara okunur, fiş doğru öğrenciye eklenir. Okunamayanı komisyon elle seçer |
| Son onay ve aktarım kayıt kayıt yapılıyordu | Listeden seçilenler birlikte onaylanır ve aktarılır |
| Yeni akademik takvim kod değişmeden girilemiyordu | Ayarlar → Akademik takvim |
| Sonuçların son açıklama günü görünmüyordu (md. 7/ğ) | Panelde ve bildirimde. 2026 yazı için 20.12.2026 |
| Tahrifat ve usulsüzlük kaydı yoktu (md. 7/h) | Komisyon kayıt açar. Kapanana kadar staj onaylanmaz, öğrenci görmez |
| Öğrenci işe giriş bildirgesini gördüğünü bildiremiyordu | Panelde iki düğme. Görünmüyorsa komisyona bildirim gider |
| Hatırlatma yoktu | Sigorta kontrolü, defter yükleme ve defterin son günü için birer bildirim |
| Parolasız hoca girişi gerçek kayıtlara ulaşıyordu | Kaldırıldı, yerine ayrı demo alanı |

Üçüncü inceleme, aynı gün:

| Bulgu | Düzeltme |
|---|---|
| Çok hesapta aynı parola denenebiliyor, oturumsuz soru sınırsız gönderilebiliyordu | Adres başına sınır |
| Oturumsuz kişi büyük dosya göndererek sunucuyu yorabiliyordu | Gövde okunmadan boyuta bakılır. Oturumsuz istek en çok 64 KB |
| Küçük görünüp açılınca belleği dolduran PDF ve JPG işleniyordu | Dosya önce ölçülür, büyüyorsa reddedilir (`lib/guard.ts`) |
| Demo ziyaretçisi ve öğrenci sınırsız dosya yükleyebiliyordu | 15 dakikalık sınır ve toplam alan sınırı |
| Silinen öğrencinin yanıtsız sorusu komisyon bildiriminde kalıyordu | Bildirim de silinir |
| Saklama süresi dolunca başvuru siliniyor, ad ve numara kalıyordu | Başka kaydı yoksa hesap da silinir |
| Telegram ve e-posta yalnız “yeni bildiriminiz var” diyordu | Sonuç cümlesi gider. Ad, firma, gerekçe ve soru metni gitmez |
| Öğretim elemanı görüşü kaydedilemiyordu (md. 7/f) | Komisyon, bölüm başkanı onayıyla görüş ekler |
| `03 08 2026` tarihi kabul ediliyordu (Tarih biçimi kuralı) | Nokta, eğik çizgi veya tire gerekir. Taramada kaybolan nokta komisyona kalır |
| Hocanın inceleme girişi dağınıktı | Tek tıkla komisyon başkanı girişi, 15 örnek kayıt ve kısa yol |
| E-posta yalnız sunucu dosyasından ayarlanıyordu | Ayarlar → E-posta gönderimi. Deneme iletisi gitmeden kaydedilmez |

Hocanın ilettiği bölüm staj sistemiyle karşılaştırma, 30 Aralık 2026:

| Bulgu | Düzeltme |
|---|---|
| Asistan 8 resmî sorunun çoğuna komisyona iletmeden yanıt veremiyordu | Soru-cevaplar ve kurallar kaynağıyla eklendi |
| Sicil fişi defterden önce teslim alınabiliyordu | Önce defter gerekir |
| 28 Ekim yarım gün hesaplanıyordu | Yarım günler tam iş günü |
| Kamu kurumundaki ücretli stajda da EK-2 zorunluydu | İşaretlenirse istenmez |
| Pazartesi dışındaki başlangıçta gerekçe alınmıyordu | Formda gerekçe alanı |
| Öğrenci başvurusunu geri çekemiyordu | İnceleme başlayana kadar geri çeker |

## Kalanlar

| Eksik | Kaynak |
|---|---|
| Aydınlatma metni ve işleme şartının kurum hukuk birimince onayı | KVKK |
| Üniversitenin saklama planındaki süre. Bulunamadı, 5 yıl varsayıldı | KVKK |
| OBS veya üniversite hesabıyla giriş. Numaranın gerçekten o kişiye ait olduğunu komisyon doğrular | Güvenlik |
| Dönem içi staj (EK-1A, md. 6). Denetim kuralları bu formu kapsam dışı bırakıyor | Yönerge |
| Yatay ve dikey geçişle gelenlerin eski stajları. Esasları bölüm belirler (md. 7/g) | Yönerge |
| Başka bölümler. Numara kuralı ve formlar Bilgisayar Mühendisliği’ne özel | Transkript |
| Gerçek evrak ve el yazısıyla deneme | Transkript |

`OPENAI_API_KEY` tanımlanırsa öğrenci soruları yurt dışındaki bir servise gider. Gerçek kullanımda boş kalmalıdır. Hoca bulut servisini yalnız ödev aşamasında ve sahte evrakla serbest bıraktı.

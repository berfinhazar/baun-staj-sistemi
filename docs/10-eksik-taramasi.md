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

## Kalanlar

| Eksik | Kaynak |
|---|---|
| Aydınlatma metni ve işleme şartının kurum hukuk birimince onayı | KVKK |
| Üniversitenin saklama planındaki süre. Bulunamadı, 5 yıl varsayıldı | KVKK |
| OBS veya üniversite hesabıyla giriş. Numaranın gerçekten o kişiye ait olduğunu komisyon doğrular | Güvenlik |
| Başka bölümler. Numara kuralı ve formlar Bilgisayar Mühendisliği’ne özel | Transkript |
| Gerçek evrak ve el yazısıyla deneme | Transkript |

`OPENAI_API_KEY` tanımlanırsa öğrenci soruları yurt dışındaki bir servise gider. Gerçek kullanımda boş kalmalıdır. Hoca bulut servisini yalnız ödev aşamasında ve sahte evrakla serbest bıraktı.

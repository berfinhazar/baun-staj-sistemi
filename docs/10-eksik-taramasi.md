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

## Karar veya ek çalışma isteyenler

| Eksik | Kaynak |
|---|---|
| Gerçek kullanıcı hesapları. Demo parolaları giriş ekranında yazıyor, parola değiştirme yok | Güvenlik |
| Veri silme ve saklama süresi. Şimdi yalnız talep iletiliyor. Hoca evrakı yıllarca arşivde istiyor | KVKK, transkript |
| Aydınlatma metni ve işleme şartının kurum hukuk birimince onayı | KVKK |
| Veritabanının ve yedeklerin şifrelenmesi | KVKK |
| Stajın veya bir bölümünün reddi, sonuca beş iş günü içinde itiraz | Yönerge md. 7/g, ğ |
| Yurt dışı stajda sigorta ve büro adımının atlanması | Yönerge md. 5/b |
| Taranmış defterin Ollama olmadan özetlenmesi | Transkript |
| Sicil fişinin yapay zekâ ile değerlendirilmesi. Şimdi yalnız arşivleniyor | Transkript |
| Komisyonun diğer üyelerine karar yetkisi. Şimdi yalnız başkan onaylıyor | Yönerge md. 7/e |
| Başka bölümler. Numara kuralı ve formlar Bilgisayar Mühendisliği’ne özel | Transkript |
| Denetleme kurulu raporu | Yönerge md. 7/ç |

`OPENAI_API_KEY` tanımlanırsa öğrenci soruları yurt dışındaki bir servise gider. Gerçek kullanımda boş kalmalıdır. Hoca bulut servisini yalnız ödev aşamasında ve sahte evrakla serbest bıraktı.

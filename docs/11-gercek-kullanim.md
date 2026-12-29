# Gerçek kullanım

## Hesaplar

- İlk başkan hesabı, sunucunun ekranında yazan kurulum koduyla açılır. Kod bir kez kullanılır.
- Dışarıdan kayıt olan herkes öğrencidir. Komisyon yetkisini yalnız başkan verir.
- **Hoca girişi:** Giriş sayfasının sağındaki demo bölümünden tek tıkla komisyon başkanı olarak girilir. Bu giriş ayrı veritabanındaki örnek kayıtları açar, gerçek öğrenci kayıtlarına ulaşmaz.
- Gerçek kayıtlarla çalışacak komisyon üyesini başkan Ayarlar → Hesaplar’dan ekler. Geçici parola bir kez gösterilir, üye ilk girişte kendi parolasını belirler.
- **Bildirim e-postaları:** E-posta bağlıysa site içi bildirimler e-postayla da gider. Soru gelince başkana “yeni soru”, asistan yanıtlayınca ve komisyon onaylayınca öğrenciye yanıt iletilir. Soru metni e-postaya girmez. Kişi, Ayarlar → Bildirimler’de “Yalnız uygulama içi”ni seçerek kapatır.
- **E-posta bağlama:** Ayarlar → E-posta gönderimi. Gmail için 2 Adımlı Doğrulama ve [uygulama şifresi](https://myaccount.google.com/apppasswords) gerekir. Kişisel Gmail’den gerçek öğrencilerin EK-3 tablosu gönderilmemelidir.
- E-posta bağlıysa kayıt sırasında ve parola unutulunca e-postaya altı haneli kod gider. Bağlı değilse öğrenci hemen girer, komisyon “hesap doğrulanmadı” uyarısını görür. Parolasını unutana başkan geçici parola verir.
- Parola en az 10 karakterdir. Değişince diğer oturumlar kapanır.

## Şifreleme ve yedek

Veritabanının tamamı AES-256 ile şifrelidir. Belgeler de bu dosyanın içindedir. Eski, şifresiz bir `staj.sqlite` varsa ilk açılışta yerinde şifrelenir.

Anahtar ilk açılışta `staj.sqlite.key` dosyasına yazılır. Veritabanıyla aynı klasörde kalırsa klasörü ele geçiren ikisini de alır. Gerçek kullanımda anahtarı `STAJ_KEY` ile verin veya `STAJ_KEY_FILE` ile başka bir yere taşıyın. **Anahtar kaybolursa veri açılamaz.** Ayrı bir yerde kopyasını saklayın.

`npm run backup` şifreli bir kopya oluşturur. Silinen bir öğrencinin verisi eski yedeklerde kalır, yedekleri de düzenli silin.

## Eski kayıtları taşıma

Sunucuyu durdurun, `npm run backup` ile yedek alın, ardından `node scripts/tasi.mjs "<eski staj.sqlite yolu>"` çalıştırın. Eski dosya değişmez, yeni kopyadaki hesaplar korunur. Eski demo başkanın kayıtları yeni başkana geçer. `@example.test` hesapları taşınır ama giriş yapamaz. Ayarlar’daki **Örnek hesap ve kayıtları sil** düğmesi bu kayıtları kaldırır.

## Veri silme

- Onaylanmış stajı olmayan öğrenci hesabını Ayarlar’dan hemen siler.
- Onaylanmış stajı olanın talebi başkana gider. Başkan siler veya gerekçesini yazarak reddeder. Son yanıt günü talepten 30 gün sonradır (KVKK md. 13).
- Saklama süresi stajın bittiği yılın sonunda başlar. Dolan kayıtlar Ayarlar’da listelenir, başkan onaylamadan silinmez.
- Silme kaydında yalnız sayı ve gerekçe türü bulunur, ad bulunmaz.

**5 yıl bir varsayımdır.** Bölümün staj yönergesinde ve bulunan üniversite belgelerinde staj evrakı için bir saklama süresi yazmıyor. Üniversitenin saklama planındaki süre öğrenilince Ayarlar’dan değiştirin.

## İnternete açmadan önce

1. Uygulama yalnız `127.0.0.1` adresini dinler. Önüne HTTPS sağlayan bir ters vekil sunucu koyun ve `X-Forwarded-Proto` ile `X-Forwarded-For` başlıklarını iletin.
2. `STAJ_KEY` değerini ayarlayın, yedeği ve geri yüklemeyi deneyin.
3. E-posta gönderimini üniversitenin posta sunucusuyla açın. Böylece e-posta adresleri doğrulanır.
4. `OPENAI_API_KEY` alanını boş bırakın veya kurumdan onay alın. Açıkken öğrencinin sorusu ve o sohbetin kısa bölümü yurt dışındaki OpenAI’ye gider. Adı, firması, numarası veya e-postası geçen soru gönderilmez, ama süzgeç her kişisel bilgiyi yakalayamaz.
5. Ayarlar’dan örnek kayıtları silin ve büro adresini girin.
6. Demo alanını da yayımlayacaksanız ona ayrı bir alan adı verin, `STAJ_DEMO_URL` ve `STAJ_HOME_URL` değerlerini girin. Yayımlamayacaksanız `STAJ_DEMO_SITE=0` yazın.
7. Aydınlatma metnini üniversitenin hukuk veya KVKK birimine onaylatın.

## Yayına alma (Render, ücretsiz)

1. `https://render.com/deploy?repo=https://github.com/berfinhazar/baun-staj-sistemi/tree/<dal>` adresi `render.yaml` dosyasını açar.
2. İstenen değerler: `STAJ_CHAIR_CODE` (en az 12 harf veya rakam), `STAJ_CHAIR_EMAIL`, `VAULT_URL` (Neon Postgres bağlantısı), `BREVO_API_KEY`, `MAIL_FROM` (Brevo’da doğrulanmış gönderen), `OPENAI_API_KEY`. Kullanılmayacak değere `yok` yazılır.
3. `VAULT_URL` yoksa site her uyanışta örnek kayıtlarla baştan başlar. Kod yine çalışır.
4. `STAJ_KEY` Render’da üretilir. Değişirse Postgres’teki kopya açılamaz.

Kopya Postgres’e şifreli gider, anahtar gönderilmez. Site 15 dakika boş kalınca uyur, ilk açılış bir dakika sürebilir. Yayındaki sitede yalnız kurgu kayıt kullanın.

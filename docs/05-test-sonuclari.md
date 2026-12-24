# Doğrulama raporu

| Deneme | Gözlenen sonuç |
|---|---|
| npm test | 8 test geçti. 25 madde için ayrı hatalı alan denemesi, 10 sentetik senaryo, kimlik, kaşe, takvim, karşılaştırma, Excel ve kaynak araması dahil. |
| npm run build | Next.js üretim derlemesi ve TypeScript geçti. Node SQLite için deneysel özellik uyarısı verdi. |
| TEST_MODEL=1 npm run test:flow | Geçici veritabanında öğrenci, başka öğrenci, başkan ve ikinci üye senaryosu geçti. |
| Ön kontrol | İmzasız senaryo reddedildi, itiraz ve yeniden yükleme işlendi. Rıza olmadan ve ücretli başvuruda Ek-2 olmadan gönderim engellendi. |
| Yetkiler | Başkasının dosyası ve öğrenciye kapalı sicil fişi erişimi engellendi. İkinci üye onay veremedi. |
| Komisyon | Bir farkla 24 uzlaşılan madde karşılaştırıldı. Önceki kararlar ikinci üyeye açılmadı. |
| Belge arşivi | Yeni sürüm yayımlanınca eski şablonun indirme adresi kapandı. |
| Büro ve danışman | Toplu seçimden 10 kayıt ve başlıklı tek Excel üretildi. Mükerrer gönderim ve aktarım engellendi. Danışman bağlantısı iptalden sonra çalışmadı. |
| node test/mail.mjs | Yerel SMTP önce reddetti. 10 kayıt onaylı kaldı. İkinci denemede kabul edilen e-postanın Excel eki açıldı ve 10 satır doğrulandı. Gerçek alıcıya ileti gönderilmedi. |
| node test/ui.mjs | Chrome ile 1360×960 masaüstü ve 390×844 mobil sayfa, öğrenci ve başkan girişi kontrol edildi. |
| Asistan | Kapsam dışı IMEI sorusu kapandı. Bilinmeyen staj sorusu başkana iletildi. Yanıt sonraki soruda kullanıldı. |

## Yerel model denemesi

Ollama üzerinde Qwen3-VL 2B ile bir sentetik PDF başvuru ve bir sayfalık defter test edildi. Eğitim senaryosu kapalıydı. EK-1 için PDF metni ve görsel model birlikte 21 doğru, 2 yanlış, 2 belirsiz karar üretti. Bunlar modelin verdiği kararların dağılımıdır. Doğruluk oranı olarak yorumlanamaz.

Örnekte gerçek kaşe yerine yazılı bir temsil vardı. Model 19'u yanlış, 20 ve 22'yi belirsiz buldu. Gerçek yükleme tarihi örnek stajdan sonra olduğu için 21 de yanlış çıktı. Defter için 10 satır JSON özeti üretildi. Küçük model metin ve işaretleri yanlış okuyabilir. Son kararı komisyon vermelidir.

Gerçek belge seti, uzun defter performansı, kurum SMTP kutusu, gerçek Telegram botu ve üniversite ağı üzerinden erişim doğrulanmadı. Özgün komisyon verisi olmadan bilimsel başarı ölçülmedi.

## Belge ve sohbet güncellemesi

11 otomatik test geçti. Belge Merkezi ve SSS üzerinden indirilen onar dosya yerel üniversite kopyalarıyla bayt düzeyinde eşleşti. İki ayrı tarayıcı hesabında doğru, yanlış, düzeltme, sayfa yenileme ve bildirimler doğrulandı. [Öğrenci sohbeti](sohbet.png) ve [komisyon yazışmaları](yazismalar.png) örnek ekranları eklendi. OpenAI istek gövdesi ve yanıt ayrıştırması sahte servis yanıtıyla sınandı. Gerçek API anahtarı kullanılmadı.

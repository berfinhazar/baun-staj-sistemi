# Mimari ve KVKK değerlendirmesi

Tek Next.js App Router uygulaması, TypeScript, React, CSS, Node 22 ve SQLite seçildi. Sunucu rolü, belge sahipliğini ve aşama geçişlerini denetler. Form, dosya ve olayları aynı yerel işlemde saklamak sunum için ayrı sunucu kurulumunu kaldırır. SQLite için Node sürücüsü kullanılır. Kurumsal ölçekte PostgreSQL, özel nesne deposu ve kuyruk çalışanına geçilir. Game Jam verisi ve hesapları paylaşılmaz.

Hedef akışta PDF/görsel → metin ve görsel çıkarımı → Zod ile JSON doğrulama → tarih ve eksik alan kuralları → komisyon. Model belirsizliğinde UNCERTAIN, servis hatasında insan incelemesi. Asistan için BM25 ile kaynak seçimi, doğrulanmış yanıt önceliği ve kaynak yoksa komisyona devir. Takvimi kod hesaplar. XLSX için fflate ve Open XML, e-posta için Nodemailer, Telegram için Bot API planlandı. Gönderilerde benzersiz işlem anahtarı ve teslim günlüğü çift gönderimi önler.

## Karar tablosu

| Yaklaşım | Maliyet varsayımı | Ölçülecek başarı | Veri riski |
|---|---|---|---|
| Kurum içi görsel model | GPU, güç, bakım, mevcut sunucu kapasitesi | Soluk kaşe ve tarama, belge başına süre | Kurum içinde yetki ve yedek denetimi |
| Türkiye’de GPU hizmeti | Saat × birim ücret + depolama | Yoğun dönemde gecikme ve doğruluk | Alt sağlayıcı, uzaktan erişim ve kayıt konumu kontrolü |
| Yerel OCR ve kurallar | Mevcut CPU ve insan inceleme süresi | Düzenli alanlarda uygun, imzada insan kontrolü gerekir | Dış aktarım azaltılır, yerel arşiv korunur |

100.000 TL görüşmedeki varsayımsal toplam. Örnek dağılım 65.000 geliştirme, 15.000 test ve destek, 5.000 yedek, 15.000 altyapı. Altyapı tavanı 12 ay için ayda 1.250 TL veya yılda 300 GPU saati için diğer giderler hariç 50 TL/saat. Bunlar teklif veya güncel fiyat değildir. Donanım + elektrik + bakım 15.000 TL’yi aşarsa mevcut CPU ile başlanır. Aynı 8–10 sentetik evrakta yanlış ret, kaçırılan hata, belirsizlik, gecikme ve belge maliyeti ölçülmeden satın alma önerilmez.

Prototipte yalnız kurgu veri. Gerçek veriden önce kurum işleme şartını, aydınlatmayı, saklama ve imhayı, erişimi ve aktarımı değerlendirmeli. Gizlilik sözleşmesi tek başına yeterli sayılmamalı. Bulut model, e-posta ve bot sağlayıcılarında yurt dışına aktarım oluşuyorsa ayrıca madde 9 incelenmeli. Mesajlarda kimlik ve ek yerine durum bağlantısı tercih edilmeli. Demo için önerilen saklama süresi 30 gün. Üretimde süre kurumca kesinleştirilir.

Kaynaklar [6698 sayılı Kanun](https://www.kvkk.gov.tr/Icerik/6649/Kisisel-Verilerin-Korunmasi-Kanunu) ve [KVKK aktarım açıklaması](https://www.kvkk.gov.tr/Icerik/2053/Yurtdisina-Aktarim).

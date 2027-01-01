# Görüşmeden uygulamaya

## Sunum sırası

| Görüşmedeki iş | Uygulamada gösterilecek işlem |
| --- | --- |
| Hatalı başvuruyu firmaya dönmeden yakalama | Takvimden başlangıç seçilir. Seçim başvuru ekranına taşınır. EK-1 ve EK-3 istenir. Ücretlide EK-2 de istenir, kamu kurumunda ve devlet katkısı istenmeyen stajda aranmaz. EK-3’teki kişi ve tarihler başvuruyla karşılaştırılır. 25 etkin madde ve belirsiz kontroller raporda gösterilir. |
| Hatalı sonuç ve yeniden gönderim | Öğrenci itiraz eder veya evrakı yeniler. Komisyon gerekçe girer. Önceki sürümler ve olay kayıtları saklanır. |
| Gerekli olduğunda evrak aslını görme | Başkan **Belge aslı iste** ile belgeyi, gerekçeyi ve teslim yerini yazar. Öğrenci talebi görür. Teslim kaydedilmeden onay tamamlanamaz. |
| Sigorta | Onaylı kayıtlar seçilir. Resmî EK-3 düzeninde tek XLSX dosyası indirilebilir veya SMTP ayarlıysa büroya gönderilebilir. Adres ayarlardan değişir. Gönderim ve taranmış onay belgesi öğrenciye bildirilir. |
| Defter | Staj bittikten sonra öğrenci PDF yükler. Komisyon yerel özet alır. İadede sayfa ve gerekçe gerekir. Örneğin 2, 4-6 girişi PDF uzunluğuyla karşılaştırılır. Yeniden yüklemede eski özet temizlenir. |
| Sicil ve son onay | Komisyon mühürlü zarfı kaydeder. Tarama isteğe bağlıdır. **Arşiv** sekmesinde yıl, öğrenci ve belge türüyle yıllar sonra bulunur. Defter kabul edilince ve sicil teslim edilince **Stajı onayla** açılır. Ardından **Danışman tablosuna aktar** kullanılır. |
| Danışman | Ad, soyad, öğrenci numarası, başlangıç, bitiş ve firma salt okunur ekranda ve Excel çıktısında yer alır. Öğrenciye not girişinin beklendiği bildirilir. OBS girişi danışmana aittir. |
| Sohbet | Öğrenci geçmiş bir konuşmayı bulup sürdürebilir. Kapsam dışı sorular kapanır. Yanıtsız sorular komisyona gider. Başkan onay, yanlış veya düzeltme kararı verir. Paylaşılabilir onaylı yanıtlar benzer sorularda kullanılır. |
| Bildirim | Uygulama içi bildirimler her zaman çalışır. E-posta ve Telegram için sunucu yapılandırması ve kullanıcı tercihi gerekir. Telefon bildirimi için uygulama ana ekrana eklenir ve HTTPS adresi gerekir. |
| Görsel süreç anlatımı | Ana sayfadaki 17 adım belgeleri bağlar. Giriş yapan öğrencinin adımı işaretlenir. |

## Takvim ve kaynaklar

[Öğrenci İşleri](https://oidb.balikesir.edu.tr/akademik-takvim) sayfası ve [2026–2027 akademik takvimi](https://baunwebapi.balikesir.edu.tr/uploads/1787731251412.pdf) incelendi. Mühendislik Fakültesi EK-2 içinde yer alır. Bahar bütünlemeleri 2 Temmuz 2027 tarihinde biter. Cumartesi hariç ilk sayılabilen gün 5 Temmuz olur. 2027 güz açılışı teyit edilene kadar bitiş hesapları tahminidir.

Planlayıcı açıldığında sunucu, yayımlanan son takvimi ve incelenen PDF’in içeriğinin değişip değişmediğini kontrol eder. Başarılı kontrol 24 saat, erişim hatası 15 dakika saklanır. Değişiklik veya bağlantı sorunu öğrenciye gösterilir. Yeni tarih aralıkları komisyon kontrolünden sonra lib/rules.ts içinde güncellenir. Kontrol sırasında öğrenci verisi gönderilmez.

[Ana sayfa fotoğrafı](https://balikesir.edu.tr/assets/gallery/baun-kampus-1600.webp) Balıkesir Üniversitesinin Çağış Yerleşkesi görselidir.

## Kurulum sınırları

Danışman tablosu varsayılan olarak uygulama içinde çalışır. Kurumun yetkilendirdiği, yalnız bu uygulamaya ayrılmış eşitlenen bir klasör varsa sunucunun .env.local dosyasına ADVISOR_SYNC_DIR için mutlak klasör yolu verilebilir. Her aktarım BAUN-Staj-Danisman.xlsx dosyasını tamamlanan kayıtlarla yeniden oluşturur. Bu dosyaya elle veri eklemeyin. Paylaşım izinleri ve bulut eşitleme kurum tarafından yönetilir. Yazma başarısızsa aktarım tamamlanmaz.

Eğitim prototipinde sentetik evrak kullanılır. Hocanın ilettiği bölüm staj sistemindeki soru-cevaplar asistana eklendi. Yetkili kurum hesabı ve veri saklama politikası gerçek kullanımdan önce sağlanmalıdır. Modelin önerisini komisyon değerlendirir. e-Devlet ile not verme görüşmede bir öneri olarak geçmiştir. Uygulama anlatılan mevcut mühürlü zarf sürecini kullanır.

## Denetim ve izleme

- Öğrenci takvimde seçtiği günü başvuruya taşır. Formda başlangıç veya cumartesi tercihi değişirse 20 iş gününe göre bitiş yeniden hesaplanır. Formdaki gerçek bitiş tarihi farklıysa elle yazılabilir. Gecikme uyarısı istisna veya kabul kararı vermez.
- Öğrenci başvuru aşamasını, zaman sıralı işlemleri ve en güncel onay belgesini panelde görür. Yeni bildirimlerde tarih ve okunma durumu saklanır. Yanıt bildiriminden ilgili konuşma açılır. Eski bildirimlerin tarih ve konuşma alanları boş kalabilir.
- Başkan ve ikinci üye son EK-1 sürümünü ayrı değerlendirir. İlerleme sayacı tek üyenin seçimlerini gösterir. Kararlar kaydedilmeden ekran kapatılırsa bu seçimler korunmaz. İki değerlendirmeden sonra son sürüme ait karşılaştırmalar açılır.
- Başkanın karşılaştırma raporu mevcut filtrelere uyar. CSV dosyasına yalnızca madde numarası, adı ve sayımlar yazılır. Uyum oranının paydası uyumlu ve farklı kararların toplamıdır. Uzlaşma bulunmayan maddeler, belirsiz model sonuçları ve kapsam dışı formlar orana dahil edilmez.
- Metin katmanlı defterlerde **PDF’den günlük kayıtlarını çıkar** seçeneği sayfa numaralı alıntılar verir. Tekrarlanan sayfa metinlerini, numaraları ve okunamayan gün başlıklarını işaretler. Bunlar birer kontrol ipucudur. Taranmış, metinsiz sayfalar görsel model veya komisyon tarafından incelenir.

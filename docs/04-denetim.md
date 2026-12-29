# EK-1 v1 · Kabul testi

[Hocanın gönderdiği belge](denetim.html) geliştirme ve komisyon değerlendirmesinde kullanılan başvuru kaynağıdır. Öğrenciler Belge Merkezi’nden üniversitenin PDF yönergesine erişir. Dış font çağrıları kaldırılmıştır. Belge kodu KDYS.FR.0296. Her denetimde 25 satır bulunur.

| Madde | Yöntem |
|---|---|
| 0 | Köşe ve başlık karşılaştırılır. EK-1A ile dönem içi birlikteyse kapsam dışı, çelişki varsa yanlış. |
| 1–4 | Öğrenci numarası, ad, kimlik basamakları, 99 için uyruk ve iletişim biçimleri |
| 5–8 | Firma, faaliyet ve iletişim. Kaşe istisnası yalnız boş alanlarda |
| 9–10 | Modelin çalışan sayısı ve mühendislik alanı değerlendirmesi |
| 11–14 | E/H alanları, geçerli gün-ay-yıl ve kronoloji |
| 15–18 | Yetkili unvanları, ad kısaltmaları, iletişim ve dahili numara |
| 19, 20, 22 | Kutuda hiç iz yoksa yanlış. Taranmamış dijital belge yanlış. İz varsa ıslaklığa görsel model veya komisyon karar verir. |
| 21 | İstanbul takvim günü ile teslim farkı. Öğrenci onayı teslimi geçemez. |
| 25 | Formdan okunan beş başlık değeri geçerli iki tam sürümle karşılaştırılır. |
| 26 | 20 iş günü, ders takvimi, tatiller ve cumartesi |

## Sentetik senaryolar

Eğitim modunda teslim 10 Temmuz 2026, normal aralık 3–28 Ağustos. Örnek metinler basitleştirilmiştir. İmza ve kaşe kanıtları eğitim girdisidir. Bu testler kural motorunu ölçer. Model doğruluğu için etiketli taramalar gerekir.

| Belge | Beklenen |
|---|---|
| 0 | Tümü doğru |
| 1 | 22 yanlış |
| 2 | 25 yanlış |
| 3 | 12 ve 26 yanlış |
| 4 | 19 yanlış |
| 5 | 1 yanlış |
| 6 | 20 yanlış |
| 7 | 10 yanlış |
| 12 | Dönem içi, çalışma dışında |
| 13 | 26 yanlış |

Taranmış formlarda OCR’ın zayıf okuduğu alan öğrenciyi geri çevirmez. Madde belirsiz sayılır ve komisyona kalır.

## Komisyon deneyi

Deney için Ayarlar’dan araştırma modu açılır. Kapalıyken başkan ön kontrol sonucunu görür ve oy vermez.

Başkan ve ikinci üye aynı form sürümünü kendi hesaplarında açar. Her üye bütün maddeleri tek seferde kaydeder. Diğer oylar gösterilmez. İkinci oy geldiğinde uzlaşılan doğru ve yanlış maddeler sisteme göre karşılaştırılır. Görsel belirsizlikler ayrı sayılır. Herhangi bir doğru/yanlış iddiası için payda yalnız uzlaşılan ve sistemin karar verdiği maddelerdir. Belirsizlik oranı ayrıca raporlanmalıdır. Yeni belgeye eski oy taşınmaz. İdari karar ve araştırma oyları ayrı işlemlerdir.

Dijital tarama tek başına mürekkebin gerçekliğini ispatlamaz. Yinelenen logolar ve görüntülerin yeniden sıkıştırılması hataya yol açabilir. Özgün 19 belge paylaşılmadığı için araştırma başarım yüzdesi verilmedi.

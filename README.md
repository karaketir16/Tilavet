# Tilavet

[Kur’an okumaya başla](https://karaketir16.github.io/Tilavet/)

Tilavet, Türkçe arayüzlü, kâr amacı gütmeyen bağımsız bir Kur’an okuma ve ezber uygulamasıdır. [Tilawa](https://tilawa.dev/) projesinden ilham alır ve [@tilawa/core](https://github.com/yazinsai/tilawa) kullanır.

**Takibi başlat** düğmesine dokunun ve okumaya başlayın. Belirli bir ayet aralığı seçmediyseniz konum belirlenince okuduğunuz sure otomatik açılır. Besmele ve birden fazla surede geçen ifadeler tek başına yetmeyebilir. Bu durumda birkaç kelime daha okuyun. Konum kesinleşene kadar söylenen kelimeler takip edilmiş sayılmaz. Kelime konumu ve olası ezber hatası sayısı cihazda hesaplanır. Tahminler hatalı olabilir.

**Ezber** modunda **Okudukça aç** ilk kullanımda açıktır. Sarı kutu o an takip edilen kelimeyi gizler. Takip ilerleyince önceki kelime açılır. Takibi durdurduğunuzda motorun son konumu belirliyse son kelime de açılır. Olası hata veya atlama işareti alan kelimeler gizli kalır. Ayetin tamamına bakmak için dokunun, tekrar dokununca ipucu kapanır. Yalnızca dokunarak çalışmak için **Okudukça aç** seçeneğini kapatın. Tercih bu tarayıcıda saklanır.

Yeşil alt çizgi motorun takip ettiği kelimeleri, sarı çerçeve güncel kelimeyi gösterir. Kırmızı çift çizgi olası hata, turuncu kesik çizgi olası atlama anlamına gelir. Motor atlamayı yeniden değerlendirirse geçici işaret kalkabilir. Takibi durdurduktan sonra **Oturum özeti** ile uyarı gelen ayete dönebilirsiniz. Yeni takip önceki işaretleri temizler.

**Ayet aralığı** ile çalışacağınız ilk ve son ayeti seçin. Yalnız bu aralık gösterilir ve değerlendirilir. Bitirdiğinizde **Durdur**’a dokunun. Ezber modundaki ampul bir kelimeyi kısa süreliğine açar. İpucu görünürken tekrar dokunursanız bir sonraki kelimeyi gösterir.

**Ezber planı** günlük hedefi, tekrar listesini ve son 30 oturumu gösterir. Başlangıç hedefi günde 5 farklı ayettir ve değiştirilebilir. Ezberde tüm kelimeleri takip edilen, ipucusuz ve uyarısız ayetler hedefe sayılır. Tekrar aralıkları 1, 3, 7, 14 ve 30 gündür. Uyarı veya ipucu bulunan ayetler tekrar listesinde öne çıkar. Önerileri tek tek kaldırabilir, çalışma geçmişini temizleyebilirsiniz. Bunlar tarayıcıda saklanır ve başka cihazlara aktarılmaz.

**Ses** bölümünde örnek okuyuşu dinleyebilir veya sonraki takip için kendi sesinizin kaydına izin verebilirsiniz. Her kayıt için ayrıca seçim gerekir. Son kayıt yalnızca açık sekmenin belleğinde tutulur. Oturum özetinden veya Ses bölümünden dinleyip silebilirsiniz. Yeni kayıt, sayfanın yenilenmesi veya sekmenin kapatılması önceki kaydı siler.

**Tecvid ve telaffuz** seçeneğini takibi başlatmadan önce açabilirsiniz. Tilawa’nın Hafs modeli hareke, mahreç, şedde, med, gunne, tefhîm ve kalkale için olası sorunları mor noktalı çizgiyle gösterir. Oturum özetinde ayet, kelime sırası ve uyarı türü yer alır. Bulguları bir hocayla kontrol edin.

**Aa** düğmesinden **Osmanî**, **Sade (İmlâî)** veya **Türkiye İmlâsı** seçin. Osmanî görünüm Medine mushafının yazımını, Sade görünüm yaygın Arapça imlâyı harekeli olarak gösterir. Türkiye İmlâsı, Mythpwr’in derlediği harekeli metni ve durak işaretlerini kullanır. Üç metinde de Amiri, Scheherazade New veya Noto Naskh Arabic yazı tipini kullanabilirsiniz. Metin, yazı tipi ve telaffuz kontrolü tercihleriniz tarayıcıda saklanır.

İlk açılışta yalnızca seçili metin yüklenir. Takip ve ezber işaretleri aynı ses referansını kullanır. Osmanî metindeki tek kelimeye karşılık gelen birkaç ayrı kelime birlikte açılır. İki takip konumunun bitişik yazıldığı yerlerde kelime iki konum da okunduğunda açılır.

Mikrofon HTTPS veya localhost gerektirir. İlk kullanımda Tilawa sunucularından model indirilir. Referans uygulamayla birlikte sunulur. Ses tarayıcıda işlenir, SDK telemetrisi kapalıdır. Son ayet, yer imleri ve görünüm tercihleri bu tarayıcıda tutulur.

**Araçlar → Kaynak tasarrufu** uzun sessizliklerde sesin modele aktarılmasını sınırlar. Üç dakika boyunca belirgin ses alınmazsa mikrofon kapanır. Çok kısık sesle okuyanlar için başlangıçta kapalıdır. Gürültülü ortamlarda tasarruf azalabilir. Tecvid kontrolünü ayrıca seçebilirsiniz. Mikrofon seviyesini takip sırasında alt çubuktan izleyebilirsiniz.

**Araçlar → Çevrimdışı kullanım ve kurulum** bölümünde **Okumayı hazırla** üç metni, yazı tiplerini ve Fâtiha örneğini indirir. **Takibi hazırla** bunlara ek olarak ses modellerini ve motoru indirir. Bu işlem mikrofonu açmaz. Hazır mesajını bekleyin. Tarayıcının site verileri temizlenirse dosyaları tekrar indirmeniz gerekir. Kurulum destekleniyorsa aynı bölümdeki düğmeyi, iPhone’da Safari’nin Paylaş menüsünü kullanın.

## Geliştirme

Node.js 24+, npm. `npm ci`, ardından `npm run dev`. Yerel adresin sonuna `/Tilavet/` ekleyin. `npm run build` ile statik çıktı dist klasörüne yazılır.

Üretim derlemesi için `npm run preview -- --port 4271` ve ayrı terminalde Chrome kuruluysa `node check.mjs http://localhost:4271/Tilavet/ --mic`. Test varsayılan olarak sentetik mikrofon kullanır. `npm test` takip olaylarını denetler. [Gerçek kayıtlarla ölçümler ve test komutları](TESTLER.md).

## Kaynaklar ve lisanslar

- Özgün uygulama kodu MIT, 2026 karaketir16. Tasarım bağımsızdır, Tilawa’nın resmî Türkçe sürümü değildir.
- [Aaqib Azeez’in murattal kayıtları](https://commons.wikimedia.org/wiki/Category:Recitations_of_the_Qur%27an_by_Aaqib_Azeez) · CC0 1.0. Fâtiha’nın 64 kbit/sn mono kopyası uygulamadadır ve seçili ayetten başlatılabilir. Diğer kayıtlar oynatma isteğiyle Wikimedia’dan gelir. Bakara beş bölüme ayrılmıştır, diğer sureler bütündür.
- Tilawa SDK ve v6 modelleri © yazinsai, MIT. [Lisans](TILAWA-LICENSE.txt) ve [katkılar](TILAWA-NOTICE.md).
- Arapça metin © 2007–2021 [Tanzil Project](https://tanzil.net/), [CC BY 3.0 ve metin koşulları](https://tanzil.net/docs/Text_License). Metni değiştirmeden kullanın. [Güncellemeler](https://tanzil.net/updates/). Kelimeler [Tilawa referansından](https://tilawa.dev/v6/reference/ref-v6-45.json) aynen alınır. Referansın yerel kopyasıyla `node prepare.mjs ref-v6-45.json` veri ve bildirimleri yeniden oluşturur.
- [Harekeli imlâî metin](public/tanzil-simple-plain.txt) © 2007–2026 [Tanzil Project](https://tanzil.net/), Simple Plain 1.1, [CC BY 3.0 ve metin koşulları](https://tanzil.net/docs/Text_License). [Numaralı özgün dosya](https://tanzil.net/pub/download/index.php?quranType=simple-plain&outType=txt-2&agree=true) telif bloğuyla birlikte aynen saklanır.
- Türkiye İmlâsı için [Mythpwr/Quran-Data](https://github.com/Mythpwr/Quran-Data/tree/80d5378fb42511c731248178b32a73bdd47b5d4c) deposundaki “sayfa düzenli (sadece ayetler).json” dosyası kullanıldı. Deponun beyan ettiği lisans [Apache 2.0](public/mythpwr-LICENSE.txt). Kaynak, Diyanet’i sayfa ve ayet düzeni için referans gösteriyor. Tilavet, ayet etiketi ve numarasız besmeleleri takip dizisinden ayırır, Kevser 2 ve 3 başındaki fazladan virgülleri çıkarır ve sözcükleri takip konumlarına göre gruplar. Özel esre (U+06EA) yalnızca gösterim sırasında standart esreye (U+0650) dönüşür. Veriyi yeniden üretmek için indirilen özgün dosyayla `node prepare-turkiye.mjs "sayfa düzenli (sadece ayetler).json"` çalıştırın.
- ONNX Runtime Web, fontlar ve diğer bileşenlerin lisansları [bildirimlerde](public/notices.txt) yer alır.

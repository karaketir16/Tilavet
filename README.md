# Tilavet

[Kur’an okumaya başla](https://karaketir16.github.io/Tilavet/)

Tilavet, Türkçe arayüzlü, kâr amacı gütmeyen bağımsız bir Kur’an okuma ve ezber uygulamasıdır. [Tilawa](https://tilawa.dev/) projesinden ilham alır ve [@tilawa/core](https://github.com/yazinsai/tilawa) kullanır.

114 sure arasında arama yapın, bir ayet seçin ve **Takibi başlat** düğmesine dokunun. Kelime konumu ve olası ezber hatası sayısı cihazda hesaplanır. Tahminler hatalı olabilir.

**Ezber** modunda **Okudukça aç** ilk kullanımda açıktır. Sarı kutu o an takip edilen kelimeyi gizler. Takip ilerleyince önceki kelime açılır. Takibi durdurduğunuzda motorun son konumu belirliyse son kelime de açılır. Olası hata veya atlama işareti alan kelimeler gizli kalır. Ayetin tamamına bakmak için dokunun, tekrar dokununca ipucu kapanır. Yalnızca dokunarak çalışmak için **Okudukça aç** seçeneğini kapatın. Tercih bu tarayıcıda saklanır.

Yeşil alt çizgi motorun takip ettiği kelimeleri, sarı çerçeve güncel kelimeyi gösterir. Kırmızı çift çizgi olası hata, turuncu kesik çizgi olası atlama anlamına gelir. Motor atlamayı yeniden değerlendirirse geçici işaret kalkabilir. Takibi durdurduktan sonra **Oturum özeti** ile uyarı gelen ayete dönebilirsiniz. Yeni takip önceki işaretleri temizler.

**Tecvid ve telaffuz** seçeneğini takibi başlatmadan önce açabilirsiniz. Tilawa’nın Hafs modeli hareke, mahreç, şedde, med, gunne, tefhîm ve kalkale için olası sorunları mor noktalı çizgiyle gösterir. Oturum özetinde ayet, kelime sırası ve uyarı türü yer alır. Bulguları bir hocayla kontrol edin.

**Aa** düğmesinden **Osmanî** veya **Sade (İmlâî)** metni seçin. Osmanî görünüm Medine mushafının yazımını, Sade görünüm yaygın Arapça imlâyı harekeli olarak gösterir. İki metinde de Amiri, Scheherazade New veya Noto Naskh Arabic yazı tipini kullanabilirsiniz. Metin, yazı tipi ve telaffuz kontrolü tercihleriniz tarayıcıda saklanır.

Sade metin ilk seçimde yüklenir. Takip ve ezber işaretleri aynı ses referansını kullanır. Osmanî metindeki tek kelimeye karşılık gelen birkaç ayrı kelime birlikte açılır. Örneğin Bakara 21’deki “يَا أَيُّهَا” tek takip konumudur.

Mikrofon HTTPS veya localhost gerektirir. İlk kullanımda Tilawa sunucularından model indirilir. Referans uygulamayla birlikte sunulur. Ses tarayıcıda işlenir, SDK telemetrisi kapalıdır. Son ayet, yer imleri ve görünüm tercihleri bu tarayıcıda tutulur.

## Geliştirme

Node.js 24+, npm. `npm ci`, ardından `npm run dev`. Yerel adresin sonuna `/Tilavet/` ekleyin. `npm run build` ile statik çıktı dist klasörüne yazılır.

Üretim derlemesi için `npm run preview -- --port 4271` ve ayrı terminalde Chrome kuruluysa `node check.mjs http://localhost:4271/Tilavet/ --mic`. Test varsayılan olarak sentetik mikrofon kullanır. `npm test` takip olaylarını denetler. [Gerçek kayıtlarla ölçümler ve test komutları](TESTLER.md).

## Kaynaklar ve lisanslar

- Özgün uygulama kodu MIT, 2026 karaketir16. Tasarım bağımsızdır, Tilawa’nın resmî Türkçe sürümü değildir.
- Tilawa SDK ve v6 modelleri © yazinsai, MIT. [Lisans](TILAWA-LICENSE.txt) ve [katkılar](TILAWA-NOTICE.md).
- Arapça metin © 2007–2021 [Tanzil Project](https://tanzil.net/), [CC BY 3.0 ve metin koşulları](https://tanzil.net/docs/Text_License). Metni değiştirmeden kullanın. [Güncellemeler](https://tanzil.net/updates/). Kelimeler [Tilawa referansından](https://tilawa.dev/v6/reference/ref-v6-45.json) aynen alınır. Referansın yerel kopyasıyla `node prepare.mjs ref-v6-45.json` veri ve bildirimleri yeniden oluşturur.
- [Harekeli imlâî metin](public/tanzil-simple-plain.txt) © 2007–2026 [Tanzil Project](https://tanzil.net/), Simple Plain 1.1, [CC BY 3.0 ve metin koşulları](https://tanzil.net/docs/Text_License). [Numaralı özgün dosya](https://tanzil.net/pub/download/index.php?quranType=simple-plain&outType=txt-2&agree=true) telif bloğuyla birlikte aynen saklanır.
- ONNX Runtime Web, fontlar ve diğer bileşenlerin lisansları [bildirimlerde](public/notices.txt) yer alır.

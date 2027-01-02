# Tilavet takip testleri

27 Aralık 2026 · Windows, Node.js 26.15.1, Tilawa 3.0.0, ONNX Runtime Node 1.31.1, FFmpeg 9.1.

## Kıraat kayıtları

İki özgün Fâtiha kaydının sahipleri çalışmalarını [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) ile paylaşmıştır. Test kayıtlarını yerel bir klasörde tutun. Test betiği kaynak sürümlerini SHA-256 ile doğrular. Uygulamadaki örnek Fâtiha, Azeez’in kaydından üretilen ayrı bir mono kopyadır.

- Aaqib Azeez (Atcovi), 4 Eylül 2026, Hafs murattal. [Kaynak ve lisans](https://commons.wikimedia.org/wiki/File:Chapter_1,_Al-Fatiha_(Murattal)_-_Recitation_of_the_Holy_Qur%27an.mp3) · [MP3](https://upload.wikimedia.org/wikipedia/commons/5/5f/Chapter_1%2C_Al-Fatiha_%28Murattal%29_-_Recitation_of_the_Holy_Qur%27an.mp3)
- Ibrahimmusa4, 8 Kasım 2024. [Kaynak ve lisans](https://commons.wikimedia.org/wiki/File:AlF%C4%81tihatulKit%C4%81b.ogg) · [Ogg](https://upload.wikimedia.org/wikipedia/commons/6/6d/AlF%C4%81tihatulKit%C4%81b.ogg)

## Tekrarlama

29 Aralık 2026’da Tilawa 3.1.0 ile altı deneme tecvid açıkken tekrarlandı. Aşağıdaki kelime kapsamları ve ilk kilit süreleri korundu. Her iki yapay atlama bulundu. Ayet kesintisinde 3. ayetin ikinci kelimesinde ek bir olası harf uyarısı oluştu. Bu denemeler tecvid doğruluğunu ölçmez.

Üretim derlemesinde `node check-offline.mjs http://localhost:4271/Tilavet/ --models` önce paketleri indirir, sonra ağı keserek üç yazımı ve sanal mikrofonla takibi dener. `node check-recording.mjs --licenses` örnek kayıtların Wikimedia lisanslarını çevrimiçi denetler. `npm test` çevrimdışı çalışır.

Node.js 24 veya üzeri ve FFmpeg ile çalıştırın. İki özgün dosyanın yollarını sırasıyla verin. Motor ilk çalıştırmada model dosyalarını indirir. Ses cihazda işlenir, telemetri kapalıdır.

```sh
npm ci
npm run test:audio -- --suite azeez.mp3 ibrahimmusa4.ogg
```

Tek bir yerel WAV dosyası için aşağıdaki komuttaki son iki sayı başlangıç suresi ve ayetidir. Varsayılan başlangıç Fâtiha 1’dir.

```sh
npm run test:audio -- kayit.wav 1 1
```

Betik ses verisini 100 ms parçalarla doğrudan `session.pushAudio` üzerinden iletir ve her oturumu `session.end()` ile tamamlar. Uygulama ve test aynı oturum seçimini ve konum filtresini kullanır. Seçili ayet aralığında hedefli takip yapılır. Aralık yoksa serbest arama yapılır. Fâtiha 1 açıkken besmelenin kelimelerini de takip edebilmek için motor Kur’an’ın başından başlatılır ve başka surelerdeki eşleşmeler de gösterilir.

**Farklı sureden başlama.** `--suite` ayrıca Rahmân 1 açıkken iki özgün Fâtiha kaydını ve 4. ayeti çıkarılmış kaydı dener. `lockedWords` motorun ham konumlarını, `displayedWords` uygulamanın takip ettiği konumları, `firstDisplayedMs` uygulamanın ilk eşleşmesini verir. İstiâze sırasında Nahl 98’in sonu ve 99’un başıyla karışan açılışlar için ayrı kontrol vardır. Aynı senaryoyu Chrome’un sanal mikrofonuyla çalıştırmak için aşağıdaki `--mic --skip --pronunciation` komutuna `--from-rahman` ekleyin.

2 Ocak 2027’de Rahmân 1 açıkken Tilawa 3.1.0 ile tecvid açık olarak denendi. Azeez kaydında 22,0 saniyede Fâtiha 3’ün ilk kelimesi, Ibrahimmusa4 kaydında 25,5 saniyede aynı ayetin ikinci kelimesi ilk kez gösterildi. İkisinde de uygulamanın takip ettiği 21 farklı konumun tamamı Fâtiha’daydı. Süreler kayıt başından hesaplandığı için istiâze ve duraklamaları içerir. Bilerek çıkarılan 4. ayeti hem doğrudan ses testi hem Chrome sanal mikrofon testi atlama olarak yakaladı.

## Gerçek ses ölçümleri

İki bağımsız kayıt ve ilk kayıttan elde edilen dört düzenleme kullanıldı. Denemeler aynı motor örneğinde ayrı oturumlarda yapıldı.

| Deneme | Ses süresi | Takip edilen konum | Fâtiha’da ilk kilit | Kesinleşen uyarı |
| --- | ---: | ---: | ---: | --- |
| Azeez | 58,78 sn | 29/29 | 8,5 sn | 0 |
| Ibrahimmusa4 | 92,71 sn | 27/29 | 13,6 sn | 0 |
| 1,2 kat hız | 48,98 sn | 29/29 | 7,6 sn | 0 |
| 4. ayet iki kez | 63,58 sn | 29/29 | 8,5 sn | 0 |
| 5. ayetin 2. kelimesi çıkarıldı | 57,97 sn | 27/28 | 8,5 sn | 1 kelime atlaması |
| 4. ayet çıkarıldı | 53,98 sn | 26/26 | 8,5 sn | 1 bölüm atlaması |

**Kelime takibi.** Pay, beklenen konumlardan en az bir kez motorun kilitlendiği benzersiz kelimelerdir. Payda, çıkarılan kelimeler düşüldükten sonra kalan konum sayısıdır. Tekrar aynı konumu ikinci kez saydırmaz. Bekletilen ve belirsiz adaylar sayılmaz. Bu ölçüm telaffuz doğruluğunu veya her kelimenin doğru anda gösterildiğini belirlemez. İkinci kaydın istiâze bölümünde motor 4,7. saniyeden itibaren Nahl 98 ve 99’a iki kez yöneldi. Uygulama bu ilk sure dışı konumları göstermiyor.

**Uyarılar.** Dört atlamasız denemede sıfır kesinleşmiş uyarı görüldü. İki yapay kesintinin ikisi de doğru yerde algılandı. Kaynaklarda bağımsız uzman hata etiketleri bulunmuyor. Küçük örneklemden genel doğruluk oranı çıkarılamaz.

**Gecikme.** İlk kilit dosya başlangıcından ilk Fâtiha konumuna kadar motora verilen ses süresidir ve girişteki sessizliği ve istiâzeyi içerir. Kesinti konumundan kesinleşen uyarıya kadar geçen ses süresi tek kelimede 13,48 sn (31,22 → 44,70), ayette 9,90 sn (24,50 → 34,40) oldu. Ölçümün çözünürlüğü 100 ms’dir. Betik ayrıca model yüklemesi hariç işlem süresini milisaniye olarak yazar. Mikrofon ve ekran gecikmesi bu ölçümlerin dışındadır.

**Düzenlemeler.** FFmpeg ile 16 kHz mono WAV’a dönüştürülür. Hız denemesinde `atempo=1.2` kullanılır. 24,50–29,30 sn arası bölüm bir denemede tekrarlanır, diğerinde çıkarılır. Kelime denemesinde 31,22–32,03 sn arası çıkarılır. Düzenlenen sesler geçici klasörde üretilir ve test sonunda temizlenir.

## Tecvid ve telaffuz

`npm run test:audio -- --pronunciation --suite azeez.mp3 ibrahimmusa4.ogg` aynı kayıtları telaffuz kontrolüyle işler. Tek dosya için `npm run test:audio -- --pronunciation kayit.wav 1 1` kullanın. `confirmed` motorun ürettiği tüm kesinleşmiş olayları, `pronunciationNotes` ise arayüzde gösterilen telaffuz notlarını içerir. Uygulama takip edilmeyen konumlara veya atlanan kelimelere ait telaffuz notlarını eler.

Altı denemede iki atlama da bulundu. İkinci kaydın girişinde Nahl suresiyle ilişkilendirilen üç uyarı ve çıkarılan ayetin ilk kelimesine gelen med uyarısı elendi. Node.js testinde kesilen bölümün hemen öncesindeki kelimede bir harf telaffuzu uyarısı kaldı. Chrome’un sanal mikrofonu farklı bir med uyarısı üretti. Sesin tarayıcıda işlenmesi sonuçları etkileyebilir.

Kayıtlardaki tecvid hataları uzmanlarca etiketlenmedi. Bu test, sinyallerin arayüze aktarımını ve atlama uyarılarıyla etkileşimini denetler.

## Sentetik olaylar ve tarayıcı

Türkiye İmlâsı’nda `npm test`, 6.236 ayeti 77.433 takip konumundan yeniden birleştirir. Sonucun SHA-256 özetini gruplama öncesi kaynak dizisiyle karşılaştırır. Nisâ 91, Mü’minûn 44, Sâffât 130, Zümer 46 ve Münâfikûn 10’da iki konum tek yazılı kelimeye karşılık gelir. Kehf 1’in sonundaki ayrı durak işareti son kelimeyle birlikte gösterilir. Test ayrıca Türkiye İmlâsı’nda yalnızca özel esrenin görüntüleme sırasında dönüştüğünü doğrular.

`npm test` ayrıca 6.236 ayetin imlâî metnini Tanzil Simple Plain 1.1 ile karşılaştırır. Ayet numarası olmayan besmeleler takip dizisinin dışında tutulur ve karşılaştırmada geri eklenir. 363 ayette birden fazla imlâî kelime tek takip konumuyla eşleşir. Testler bu gruplamadan sonra metnin kayıpsız kaldığını ve her ayetin takip konumu sayısının Osmanî kaynakla eşleştiğini denetler.

`npm test` belirsiz konum, geri çekme, tekrar, sure değişimi, geçici atlama, düzeltme, çakışan işaretler ve oturum sıfırlamayı örnek olaylarla sınar.

`npm run build` ve `npm run preview -- --port 4271` sonrasında ayrı terminalde Chrome ile çalıştırın.

```sh
node check.mjs http://localhost:4271/Tilavet/ --mic
```

375 ve 1280 piksel genişlikte taşma, ezber, gezinme, yer imi, mikrofon açma, iptal, durdurma ve özet denetlenir. Chrome’un sanal mikrofonuna ayet kesintili gerçek ses vermek için PowerShell örneği aşağıdadır.

```powershell
ffmpeg -i azeez.mp3 -filter_complex "aresample=16000,aformat=channel_layouts=mono,asplit=2[a][b];[a]atrim=end=24.5[l];[b]atrim=start=29.3,asetpts=PTS-STARTPTS[r];[l][r]concat=n=2:v=0:a=1" atlama.wav
$env:TILAVET_MIC_WAV = "atlama.wav"
node check.mjs http://localhost:4271/Tilavet/ --mic --skip --pronunciation
```

Bu deneme Ezber modunda başlar. Güncel kelimenin kapalı kalmasını, takip edilen önceki kelimelerin açılmasını, otomatik açmayı kapatıp açmayı ve dokunarak ipucu almayı denetler. Atlanan üç kelimenin gizli kalmasını, özetten ayete dönüşü, Oku modunda işaretlerin görünmesini ve yeni oturumda temizliği de sınar. Fiziksel mikrofon ve telefon donanımının etkileri ayrıca ölçülmelidir.

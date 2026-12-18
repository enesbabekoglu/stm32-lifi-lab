## Enerji vermeden önce

- İki kartın USB kablolarını çıkar. Ön kenarda iç mavi hat GND, dış kırmızı hat artı olmalı. Arka kenarda iç kırmızı hat artı, dış mavi hat GND'dir. F ön, B arka hattı gösterir. Örneğin F-GND@4.5, 4 ve 5 sütunları arasındaki ön mavi deliktir.
- Aynı sütunda a–e ve f–j iki ayrı gruptur. Güç hatlarının boydan boya sürekliliğini ve artı ile GND arasında kısa devre olmadığını multimetreyle kontrol et. TX beslemesi 5 V, RX beslemesi 3,3 V. Kartları kabloyla birbirine bağlama.
- **2N2222A** düz yüzü sana bakarken, bacaklar aşağıdayken soldan sağa E-B-C kabul edildi. P2N2222A'da sıra C-B-E olabilir. Devre dışında multimetrenin diyot modunda kırmızı prob tabandayken diğer iki bacağa doğru yaklaşık 0,6–0,8 V beklenir. Bu test tabanı bulur. E ve C için parçanın üretici çizimini veya transistör test soketini kullan.
- **BPW34** üzerinde çıkıntılı uç katottur. Işık almıyorken diyot modunda kırmızı prob anotta, siyah prob katotta ileri yönde iletim görülür. Ters bağlayınca iletmemelidir. Devrede katot 2f üzerinden 1,65 V'a, anot 2e üzerinden GND'ye gider.
- Elektrolitiklerde şeritli uç eksidir. MCP6022 çentiğini sola getir. Yatay dirençlerin altında kalan 8b–10b ve 7d–10d deliklerini boş bırak.

## Yazılımı yükleme

1. İlk bağlantıdan önce Windows'ta [ST-LINK sürücüsünü](https://www.st.com/en/development-tools/stsw-link009.html) kur. Vericiyi ve alıcıyı kendi bilgisayarlarına mikro USB **veri** kablolarıyla bağla. Kırmızı güç göstergesi (LD2) yanmalı. Sadece şarj kablosuyla kart tanınmaz.
2. **Belgeler → Kaynak kod** bölümünden verici için `tx.bin`, alıcı için `rx.bin` dosyasını indir. Dosyalar `firmware/bin/` klasöründe de bulunur. Her dosyayı ilgili kartın yeni beliren ST-LINK sürücüsüne (`NOD_L011K4` veya `NODE_L011K4`) sürükle. İki kartın sürücü adı aynı olabilir.
3. Haberleşme göstergesi (LD1) kırmızı ve yeşil yanıp sönerken kabloyu çıkarma. Sürücü yeniden bağlanabilir. Kart sıfırlanıp programı başlatır. `FAIL.TXT` oluşursa içindeki hatayı oku ve doğru dosyayı yeniden yükle.
4. Her bilgisayarda o karta ait sanal seri bağlantı noktasını aç. **115200 baud, 8 veri biti, eşlik yok, 1 dur biti (8N1)** seç. Akış denetimi ve yerel yankı kapalı olsun. Terminal açıkken her kartta B1'e bas. Vericide `[TX] Li-Fi PB4/D12`, alıcıda `[RX] Li-Fi PA0/A0` ile başlayan satırı ara.

Bağlantı noktası seçimi, tam açılış satırları, eksik sürücü, ST-LINK güncellemesi, STM32CubeProgrammer ve kaynak koddan derleme için **Belgeler → Yazılımı yükleme** bölümünü aç.

## İlk ışık ve alıcı ayarı

1. Alıcıda 8f ile toprak arasında yaklaşık 1,65 V ölç. 15 cm'den başla. Vericinin kızılötesi diyot kubbesi ve fotodiyot penceresi aynı yükseklikte birbirine baksın. BPW34'e 2–3 cm uzunlukta siyah tüp tak. Güneş ışığını kes.
2. Vericide `/test` yazıp Enter'a bas. Alıcıda `[RX] (27 bayt, CRC OK) STM32 Li-Fi test 0123456789` görünmeli. Yeşil kullanıcı göstergesi (LD3) her geçerli çerçevede yaklaşık 5 ms yanar.
3. Vericide `/tekrar` yazıp Enter'a bas. Telefonun ön kamerasıyla kızılötesi parlamayı kontrol et. Bazı kameralar bu ışığı filtreler. Alıcıda `s` tuşuyla genliği kontrol et. Hizalamayı iyileştirdikçe mesafeyi artır.
4. Osiloskobun toprak klipsini alıcının toprak hattına bağla. 6f, 7e ve 4a noktalarını sırayla ölç. `/tekrar` komutunu yeniden vererek iletimi durdur.

## Parça alternatifleri

BC547B kullanırsan C-B-E dizilimine dikkat et. Kollektör akım sınırı 100 mA'dir. **R_LED = 68 Ω** ile yaklaşık 50 mA, **R_B = 1 kΩ** ile yaklaşık 2,4 mA taban akımı hedefle. Ödevdeki ana seçenek 2N2222A'dır.

MCP6022-I/P ve MCP6002-I/P aynı DIP-8 bacak dizilimine sahiptir. 10 MHz bant genişliği için MCP6022 kullanıldı.

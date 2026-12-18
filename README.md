# STM32 Li-Fi Laboratuvarı

STM32 NUCLEO-L011K4 ile kızılötesi Li-Fi prototipi. Bursa Teknik Üniversitesi, Elektronik Devreler I tasarım ödevi kapsamında hazırlandı.

- **Verici (TX):** UART'tan gelen metin Manchester (IEEE 802.3) ile kodlanır. TIM2 kesmesiyle 10 kbit/s hızında gönderilir: PB4 → 2N2222A → 940 nm IR LED.
- **Alıcı (RX):** BPW34 fotodiyot ters kutupludur. Sinyal sırasıyla şu katlardan geçer: MCP6022 transimpedans yükselteci → 339 Hz yüksek geçiren filtre → ×6 kazanç katı (iki 100 kΩ paralel) → 160 kS/s ADC + DMA. Manchester kodu çözülür, CRC-16 denetlenir ve metin UART'a yazılır.
- **Simülatör:** Three.js ile iki breadboard'un birebir 3D modeli. Parçalar sökülüp takılabilir, adım adım kurulum rehberi, 4 kanallı sanal osiloskop ve devre şemaları var.

## Klasörler
| Klasör / dosya | İçerik |
|---|---|
| `firmware/` | TX ve RX kaynak kodu (CMSIS, register seviyesi), `Makefile`, kanal simülasyonlu testler, hazır `bin/tx.bin` ve `bin/rx.bin` |
| `web/` | 3D simülatör (Vite + Three.js) |
| `schematics/` | TX/RX şemaları (300 dpi PNG), LTspice `.asc`, ngspice `.cir` dosyaları ve `RESULTS.md` |
| `docs/` | Malzeme listesi, hesaplamalar, kurulum notları |
| `KURULUM_REHBERI.md` | Gerçek kurulum: delik delik adımlar, kontroller, osiloskop ölçüm noktaları |
| `CALISMA_MANTIGI.md` | Sistemin çalışma mantığı ve rapor için hesaplar |

## Hızlı başlangıç

**Kartlara yükleme:** Her Nucleo bilgisayara takılınca `NOD_L011K4` adlı bir USB disk olarak görünür. `firmware/bin/tx.bin` dosyasını verici kartın diskine, `rx.bin` dosyasını alıcı kartın diskine sürükle. Seri terminal ayarı: 115200 8N1.

**Firmware'i derlemek ve test etmek:**
```bash
cd firmware && make && make test
```
`arm-none-eabi-gcc` gerekir. STM32CubeIDE ile derleme anlatımı için `firmware/README.md` dosyasına bak.

**Simülatörü çalıştırmak:**
```bash
cd web && npm install && npm run dev
```
Ardından tarayıcıda http://127.0.0.1:5180 adresini aç. Statik derleme için `npm run build` kullan (çıktı `web/dist/`).

## Lisans notları
- `firmware/cmsis/`: STMicroelectronics ve Arm CMSIS dosyaları, kendi lisans dosyalarıyla (Apache-2.0 / BSD-3-Clause).
- `web/public/textures/`: Poly Haven dokuları (CC0).

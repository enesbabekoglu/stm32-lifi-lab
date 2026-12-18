# Li-Fi Prototipi – Tam Malzeme Listesi (TX + RX, sadece breadboard, lehimsiz)

## A. Ana kartlar ve kurulum
| # | Malzeme | Adet | Not |
|---|---|---|---|
| 1 | STM32 NUCLEO-L011K4 | 2 | 1 verici (TX), 1 alıcı (RX) |
| 2 | USB-A (veya USB-C) → micro-USB **data** kablosu | 2 | Şarj kablosu olmaz; ST-LINK + UART buradan |
| 3 | Beyaz breadboard 400 delik (yarım boy) | 2 | Her devre ayrı breadboard'da |
| 4 | Erkek-erkek jumper kablo (10–20 cm) | en az 17 | Verici 5, alıcı 12 bağlantı; kalanı yedek |

## B. Verici (TX) devresi
| # | Malzeme | Adet | Görev |
|---|---|---|---|
| 5 | IR LED 940 nm, 5 mm (öneri: Vishay TSAL6200; muadil IR333) | 1 (+1 yedek) | Optik verici |
| 6 | 2N2222A NPN, TO-92 | 1 (+1 yedek) | LED'i anahtarlayan sürücü (2N7000 3,3 V kapıda sınırda kalır, önerilmez) |
| 7 | 47 Ω direnç, 1/4 W | 1 | R_LED: (5 − 1,4 − 0,2) V / 47 Ω ≈ 72 mA tepe akım |
| 8 | 470 Ω direnç | 1 | R_B: taban akımı ≈ 5,2 mA → transistör tam doyumda |
| 9 | 10 kΩ direnç | 1 | Taban-emetör pull-down (reset sırasında LED sönük) |
| 10 | 100 µF / 16 V elektrolitik | 1 | 5 V hattında LED darbe akımı tamponu |
| 11 | 100 nF seramik ("104") | 1 | 5 V dekuplaj |

## C. Alıcı (RX) devresi
| # | Malzeme | Adet | Görev |
|---|---|---|---|
| 12 | BPW34 fotodiyot (varsa BPW34F daha iyi) | 1 (+1 yedek) | Ters kutuplu (1,65 V) optik alıcı. **LDR (ışığa duyarlı direnç) kullanılamaz:** 20–30 ms tepki süresi 10 kbit/s için ~500 kat yavaştır ve 940 nm'yi neredeyse görmez. Muadili: 5 mm IR PIN fotodiyot (ör. PD333). |
| 13 | **MCP6022-I/P** (DIP-8, çift op-amp, rail-to-rail, 10 MHz) — MCP6002-I/P ile bacak bacağa aynı | 1 (+1 yedek) | B: TIA · A: kazanç katı |
| 14 | 22 kΩ direnç | 1 | R_F (TIA): 1 µA → 22 mV |
| 15 | 47 pF seramik ("47"/"470") | 1 | C_F: TIA kararlılığı, bant ≈ 154 kHz |
| 16 | 10 kΩ direnç | 3 | 2: 1,65 V orta nokta bölücü · 1: kazanç katı R1 |
| 17 | 10 µF / 16 V elektrolitik | 1 | 1,65 V orta noktayı sabitler |
| 18 | 100 nF seramik ("104") | 3 | HPF kondansatörü · op-amp dekuplajı · orta nokta |
| 19 | 4,7 kΩ direnç | 1 | HPF: fc = 1/(2π·4,7 kΩ·100 nF) ≈ 339 Hz (100–500 Hz şartı ✓) |
| 20 | 100 kΩ direnç | 2 | Kazanç katı R2 ∥ R3: iki 100 kΩ paralel = 50 kΩ (47 kΩ yerine), kazanç = 1 + 50k/10k = 6 |
| 21 | 1 kΩ direnç + 1 nF seramik ("102") | 1 + 1 | ADC girişi RC süzgeci (≈159 kHz) |

## D. Montaj yardımcıları (lehim yok, sadece breadboard)
| # | Malzeme | Adet | Görev |
|---|---|---|---|
| 22 | Siyah pipet veya siyah elektrik bandından tüp (5–8 mm çap, 2–3 cm) | 1 | BPW34'ün önüne geçer, ortam ışığını keser |

## E. Araç ve yazılım
- Multimetre (bağlantı ve bacak kontrolü için), yan keski (bacak kısaltmak için)
- Osiloskop (laboratuvarda; TIA çıkışı ve HPF çıkışı ölçümü)
- Telefon kamerası (IR LED gözle görünmez; ön kamera genelde daha iyi gösterir)
- STM32CubeIDE (ücretsiz) veya arm-none-eabi-gcc · seri terminal (PuTTY / Tera Term, 115200 8N1)

> **Direnç toplamı:** 47 Ω ×1 · 470 Ω ×1 · 1 kΩ ×1 · 4,7 kΩ ×1 · 10 kΩ ×4 · 22 kΩ ×1 · 100 kΩ ×2
> **Kondansatör toplamı:** 47 pF ×1 · 1 nF ×1 · 100 nF ×4 · 10 µF ×1 · 100 µF ×1
> Hepsi hazır direnç/kondansatör setlerinde bulunur. 47 pF yoksa 22–33 pF da çalışır.

## Alternatif: 2N2222A yerine BC547B
- Çalışır, ama BC547'nin kollektör akım sınırı 100 mA (2N2222A: 600 mA). LED akımını ~50 mA'ya düşür: **R_LED = 68 Ω**, **R_B = 1 kΩ** (I_B ≈ 2,4 mA, hFE 200–450 olduğu için rahat doyum).
- Bacak sırası farklı: düz yüz sana bakarken, bacaklar aşağıdayken BC547 = **C-B-E**; yaygın 2N2222A = **E-B-C** (onsemi P2N2222A = C-B-E). Takmadan önce multimetre diyot testiyle doğrula.
- Ödev metni "2N2222 veya 2N7000" diyor; hoca katıysa 2N2222A kullanın.


## Eksik parçalar için satın alma linkleri (17.12.2026 stok kontrolü)
MCP6002'nin DIP-8 kılıfı Türkiye'deki hobi mağazalarında yok (sadece SMD). Yerine **MCP6022-I/P** alın: aynı bacak dizilimi,
3,3 V'ta çalışır, rail-to-rail, bant genişliği daha yüksek (10 MHz). Devrede başka hiçbir değişiklik gerekmez.

| Parça | Adet | Link | Fiyat (KDV dahil) |
|---|---|---|---|
| MCP6022-I/P DIP-8 | 2 | https://www.motorobit.com/mcp6022-ip-dip-8-opamp-entegresi | 78,00 TL |
| 100 nF 63 V multilayer (2,5 mm) | 5 | https://www.direnc.net/100nf-63v-25mm-multilayer | ~2,36 TL |
| 47 pF 63 V mercimek (2,5 mm) | 2 | https://www.direnc.net/47pf-63v | ~0,47 TL |
| 1 nF 63 V seramik | 2 | https://www.direnc.net/1nf-63v-seramik | ~0,47 TL |
| 10 µF 16 V elektrolitik | 2 | https://www.direnc.net/10uf16v | ~1,01 TL |
| 100 µF 16 V elektrolitik | 2 | https://www.direnc.net/100uf16v | ~1,18 TL |

Tek siparişte almak isterseniz hepsi Motorobit'te de var (47 pF yalnızca setin içinde):
- 100 nF: https://www.motorobit.com/100nf-63v-25mm-multilayer-kondansator
- 1 nF: https://www.motorobit.com/1nf-100v-5mm-polyester-kondansator
- 10 µF: https://www.motorobit.com/10uf-16v-elektrolitik-kondansator-5x11mm
- 100 µF: https://www.motorobit.com/100uf-16v-elektrolitik-kondansator-5x11mm
- Seramik set (47 pF, 1 nF, 100 nF dahil 10 çeşit, 300 adet, 312 TL): https://www.motorobit.com/seramik-kondansator-seti-10-cesit-300-adet-kutulu

Büyük breadboard: gerekmiyor, iki devre de 30 sütunlu (400 delik) breadboard'a sığıyor. Alıcı tarafında daha rahat çalışmak
isterseniz 830 delikli tekli breadboard: https://www.direnc.net/tekli-breadboard (60,86 TL, stokta).

## Dirençler: renk kodları ve linkler (1/4 W, hepsi Direnc.net'te stokta, tanesi ~0,23 TL)
| Değer | Adet | 4 bant (karbon, bej) | 5 bant (metal film, mavi) | Link |
|---|---|---|---|---|
| 47 Ω | 1 | sarı-mor-siyah-altın | sarı-mor-siyah-altın-kahve | https://www.direnc.net/47r-14w-direnc |
| 470 Ω | 1 | sarı-mor-kahve-altın | sarı-mor-siyah-siyah-kahve | https://www.direnc.net/470r-14w-direnc |
| 1 kΩ | 1 | kahve-siyah-kırmızı-altın | kahve-siyah-siyah-kahve-kahve | https://www.direnc.net/1k-14w-direnc |
| 4,7 kΩ | 1 | sarı-mor-kırmızı-altın | sarı-mor-siyah-kahve-kahve | https://www.direnc.net/47k-14w-direnc-1 |
| 10 kΩ | 4 | kahve-siyah-turuncu-altın | kahve-siyah-siyah-kırmızı-kahve | https://www.direnc.net/10k-14w-direnc |
| 22 kΩ | 1 | kırmızı-kırmızı-turuncu-altın | kırmızı-kırmızı-siyah-kırmızı-kahve | https://www.direnc.net/22k-14w-direnc |
| 100 kΩ | 2 | kahve-siyah-sarı-altın | kahve-siyah-siyah-turuncu-kahve | elimizdeki setten (47 kΩ yerine paralel çift) |
| 68 Ω (yalnız BC547B ile) | 1 | mavi-gri-siyah-altın | mavi-gri-siyah-altın-kahve | https://www.direnc.net/68r-14w-direnc |
Not: Direnc.net'te 4,7 kΩ'un linki "47k-...-1" diye bitiyor ("47k-..." 47 kΩ'dur); sayfa başlığından değeri kontrol edin.
600'lük metal film set (152,77 TL) 22 kΩ hariç hepsini içerir: https://www.direnc.net/1/4w-metal-film-direnc-paketi-600-adet
Emin olamadığınız direnci multimetrenin Ω kademesiyle ölçün.

## Transistör
- 2N2222 TO-92 (Direnc.net, 1,86 TL, stokta): https://www.direnc.net/2n2222-transistor-bjt-npn-to-92
- 2N2222 TO-92 (Motorobit, 1,56 TL, stokta): https://www.motorobit.com/2n2222-to92-npn-transistor
- Metal kılıflı (TO-18) 2N2222'yi almayın; breadboard'da TO-92 daha rahat. Bacak sırası üreticiye göre E-B-C ya da C-B-E olabilir:
  multimetrenin diyot kademesinde taban (B) iki bacağa da ~0,6–0,7 V gösterir; emetör–taban değeri kollektör–tabandan birkaç mV yüksektir.

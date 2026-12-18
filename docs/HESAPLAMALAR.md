## Verici ve anahtarlama

**LED seri direnci** için R_LED = (V_CC − V_F − V_CE(sat)) / I_LED = (5 − 1,35 − 0,2) / 0,072 ≈ 47,9 Ω. E12 serisinden **47 Ω** seçildi. Tepe akımı 73,4 mA olur. TSAL6200 için sürekli akım sınırı 100 mA'dir. Dirençte P = I²R ≈ 0,25 W tepe (ngspice: 0,27 W), Manchester iletiminde %50 görev oranıyla ortalama **0,125–0,135 W** çıkar. Direnç ısınmasını ortalama güç belirler, bu yüzden ¼ W direnç yeterlidir; daha fazla pay için ½ W ya da 56 Ω kullanılabilir. Beklemede LED sönüktür.

**Transistör** için I_B = (3,3 − 0,85) / 470 = 5,2 mA. Zorlanmış β ≈ 73 / 5,2 = 14 olduğundan 2N2222A doyuma girer. 225 ns depolama süresi 50 µs yarım bitten çok kısadır. R_BE = 10 kΩ üzerinden 0,085 mA akar. Reset sırasında tabanı aşağı çeker.

## Optik bütçe

TSAL6200 için tipik ışınım şiddeti I_e ≈ 0,73 × 72 = 52 mW/sr. Eksen üzerinde ışınım E = I_e / d², algılanan güç P = E × 7,5 mm², fotodiyot akımı I_ph = 0,6 A/W × P. Yarı şiddet açısı ±17°'dir.

| Mesafe | E | I_ph | TIA salınımı | ADC tepe-tepe |
|---|---|---|---|---|
| 15 cm | 2,31 W/m² | ≈10 µA | 220 mV | ≈1,25 V |
| 30 cm | 0,58 W/m² | ≈2,6 µA | 57 mV | ≈0,31 V |
| 50 cm | 0,21 W/m² | ≈0,9 µA | 20 mV | ≈0,11 V |

15 cm'de yaklaşık 17 µW alınır. Alt sınırdaki LED ile akım yaklaşık 6 µA olabilir. Değerler eksenler çakıştığında beklenen yaklaşık değerlerdir.

## Referans ve akım-gerilim dönüşümü

İki adet 10 kΩ dirençle Vmid = 3,3 × 10 / (10 + 10) = **1,65 V**. Bölücü akımı 165 µA'dir. 10 µF ∥ 100 nF, 339 Hz üzerindeki empedansı 50 Ω altında tutar.

B katında V_OUTB = 1,65 V + I_ph × 22 kΩ. Her 1 µA için 22 mV artış olur. Doyum sınırında I_ortam + I_sinyal < (3,28 − 1,65) / 22 kΩ ≈ **74 µA**. Doyumdan sonra filtre kırpılan bilgiyi geri getiremez.

C_in ≈ (33 + 6 + 3 + 5) pF = 47 pF. 45° faz payı için C_F ≥ √(C_in / (2π R_F GBW)). Alt sınır 10 MHz MCP6022 ile 5,9 pF, 1 MHz MCP6002 ile 18,6 pF olur. 47 pF seçilirse f = 1 / (2π × 22 kΩ × 47 pF) ≈ **154 kHz**. Yükselme süresi yaklaşık 2,3 µs'dir.

## Yüksek geçiren filtre ve kazanç

f_c = 1 / (2π × 4,7 kΩ × 100 nF) ≈ **339 Hz**, hedef 100–500 Hz aralığındadır. |H| = f / √(f² + f_c²) ile 50 Hz'de 0,15 (−17 dB), 100 Hz'de 0,28 (−11 dB), 5 kHz'de 0,998 bulunur. τ = 470 µs. En uzun sabit seviye boyunca düşüş 1 − exp(−100/470) ≈ %19. Önsöz 3,2 ms yani 6,8 τ sürer.

Osiloskopta OUTB ile HPF'yi karşılaştır. Ortam ışığı 12 µA iken OUTB'nin başlangıç seviyesi yaklaşık 1,91 V, HPF'ninki 1,65 V olur. Ortam ışığını artırdığında OUTB'nin DC seviyesi yükselir. HPF gerilimi Vmid çevresinde kalır.

A katının geri besleme direnci, paralel bağlı iki 100 kΩ'dur (R2 ∥ R3): 100 × 100 / (100 + 100) = 50 kΩ. Kazanç G = 1 + 50 / 10 = **6** (15,6 dB). R1, Vmid'e döner. Bant genişliği GBW / G ≈ 1,67 MHz, MCP6002 ile 167 kHz. ADC girişinde 1 / (2π × 1 kΩ × 1 nF) ≈ **159 kHz**. Bu ağ örnekleme darbesini op-amptan ayırır. 12 bitte bir sayım 3,3 / 4095 ≈ 0,806 mV.

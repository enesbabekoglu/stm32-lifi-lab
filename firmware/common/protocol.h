/* Verici ve alıcının ortak çerçeve biçimi ve zamanlaması.
 * PB4/D12'den gönderilen ışık dizisi alıcıda PA0/A0 üzerinden örneklenir.
 * Çerçeve önsöz (4 × 0xAA) ve eşzamanlama sözcüğüyle (0x2DD4) başlar.
 * Ardından uzunluk (1 bayt), veri (1–64 bayt) ve CRC-16 (döngüsel artıklık denetimi) gelir. */
#ifndef PROTOCOL_H
#define PROTOCOL_H

#ifndef LIFI_BITRATE
#define LIFI_BITRATE 10000u
#endif
#if LIFI_BITRATE != 10000 && LIFI_BITRATE != 20000
#error "Her iki kartta da 10000 veya 20000 bit/s secin"
#endif

/* Manchester kodunda her bit iki eşit süreye ayrılır. 10 kbit/s hızında
 * yarım bit 50 µs sürer. 160 kS/s (saniyede 160 bin örnek) ile bu süreye
 * 8 örnek düşer. 20 kbit/s hızında ise yarım bit başına 4 örnek alınır. */
#define SAMPLE_HZ      160000u
#define CHIP_SAMPLES   (SAMPLE_HZ / (2u * LIFI_BITRATE))
#define PREAMBLE_BYTE  0xAAu
#define PREAMBLE_LEN   4u
#define SYNC_WORD      0x2DD4u
#define MAX_PAYLOAD    64u
/* Önsöz, iki eşzamanlama baytı, uzunluk ve iki CRC baytı. */
#define FRAME_OVERHEAD (PREAMBLE_LEN + 2u + 1u + 2u)
#define MAX_FRAME      (FRAME_OVERHEAD + MAX_PAYLOAD)
/* İki çerçeve arasındaki sessizlikte alıcı yeniden eşzamanlama aramaya döner. */
#define GAP_MS         5u

#endif

/* Verici kartta metni çerçeveye, çerçevenin bitlerini ışık seviyelerine dönüştürür.
 * PB4/D12 yüksekken kızılötesi LED (ışık yayan diyot) yanar.
 * CRC-16 (döngüsel artıklık denetimi) alıcının iletim hatalarını saptamasını sağlar. */
#include "manchester_tx.h"
#include "crc16.h"

/* Önsöz, eşzamanlama sözcüğü, uzunluk, veri ve CRC alanlarını sırayla yazar.
 * Geçersiz uzunlukta tamponu değiştirmeden 0, başarıda toplam bayt sayısını döndürür. */
unsigned mtx_frame(uint8_t *frame, const uint8_t *payload, unsigned len)
{
    if (!len || len > MAX_PAYLOAD)
        return 0;
    unsigned n = 0;
    /* 1010... dizisinde yalnız bit ortalarında kenar oluşur. */
    while (n < PREAMBLE_LEN)
        frame[n++] = PREAMBLE_BYTE;
    /* Alıcı, 0x2D ve 0xD4'ü bu sırayla görünce sonraki baytı uzunluk olarak okur. */
    frame[n++] = SYNC_WORD >> 8;
    frame[n++] = (uint8_t)SYNC_WORD;
    /* start uzunluk baytını gösterir. Böylece CRC yalnız uzunluğu ve veriyi kapsar. */
    unsigned start = n;
    frame[n++] = len;
    for (unsigned i = 0; i < len; ++i)
        frame[n++] = payload[i];
    uint16_t crc = crc16(frame + start, len + 1);
    /* Eşzamanlama sözcüğünde olduğu gibi CRC'nin de önce yüksek baytı gider. */
    frame[n++] = crc >> 8;
    frame[n++] = (uint8_t)crc;
    return n;
}

/* Her yarım bitin seviyesini gerektiğinde hesaplayarak ayrı bir dizi tutmaktan kaçınır.
 * IEEE 802.3 kuralına göre bit ortasında düşen kenar 0, yükselen kenar 1 anlamına gelir. */
unsigned mtx_chip(const uint8_t *frame, unsigned index)
{
    /* Bayt başına 16 yarım bit, önce bit 7. IEEE 802.3 gereği
     * ilk yarı bitin tersi, ikinci yarı kendisidir (0 → 10, 1 → 01). */
    unsigned bit = (frame[index / 16] >> (7 - (index / 2) % 8)) & 1u;
    /* Çift indiste ilk yarıdayız. Bit ile 1'in özel VEYA işlemi seviyeyi tersine çevirir. */
    return bit ^ ((index & 1u) == 0);
}

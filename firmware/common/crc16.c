/* Verici ve alıcı için CRC-16 (döngüsel artıklık denetimi) hesabı.
 * Pinlerden bağımsızdır. Başlangıç değeri 0xFFFF, üreteç polinomu
 * x¹⁶ + x¹² + x⁵ + 1'dir (en yüksek terim yazılmadan 0x1021). */
#include "crc16.h"

/* Her bayt için kalanı XOR (özel VEYA) ve kaydırma işlemleriyle günceller. */
/* CCITT-FALSE: en yüksek bit önce, yansıtma ve son XOR yok.
 * Alıcı her baytı geldiğinde işler, son kesmeye toplu hesap bırakmaz. */
uint16_t crc16_update(uint16_t crc, uint8_t byte)
{
    /* Baytı üst sekiz bitle birleştir. Her kaydırmada çıkan bit 1 ise
     * polinomla özel VEYA işlemi yaparak bölme işleminin kalanını güncelle. */
    crc ^= (uint16_t)byte << 8;
    for (unsigned i = 0; i < 8; ++i)
        crc = (uint16_t)((crc << 1) ^ ((crc & 0x8000u) ? 0x1021u : 0u));
    return crc;
}

/* Her yeni dizi için aynı başlangıç değerinden yola çıkarak baytları sırayla işle. */
uint16_t crc16(const uint8_t *data, unsigned len)
{
    uint16_t crc = CRC_INIT;
    while (len--)
        crc = crc16_update(crc, *data++);
    return crc;
}

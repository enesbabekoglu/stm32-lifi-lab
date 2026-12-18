/* Her iki kartın CRC-16 (döngüsel artıklık denetimi) arayüzü.
 * Uzunluk ve veri baytları üzerinde çalışır, doğrudan pin kullanmaz. */
#ifndef CRC16_H
#define CRC16_H

#include <stdint.h>

#define CRC_INIT 0xFFFFu
/* Alıcı ilk baytta CRC_INIT ile başlar, sonraki baytlarda önceki sonucu kullanır. */
uint16_t crc16_update(uint16_t crc, uint8_t byte);
/* Verici, bellekte hazır olan bayt dizisinin denetim değerini tek çağrıda hesaplar. */
uint16_t crc16(const uint8_t *data, unsigned len);

#endif

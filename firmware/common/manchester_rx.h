/* Alıcı kartta PA0/A0 girişinden gelen ADC (analog-dijital çevirici)
 * örneklerini Manchester koduna göre çözmek için tutulan durum bilgileri.
 * CRC (döngüsel artıklık denetimi) sonucu ready alanından okunur. */
#ifndef MANCHESTER_RX_H
#define MANCHESTER_RX_H

#include <stdint.h>
#include "protocol.h"

enum { MRX_EMPTY, MRX_OK, MRX_BAD_CRC };
enum { MRX_MIN_SPAN = 25 }; /* 3,3 V ve 12 bitte yaklaşık 20 mV. */

typedef struct {
    /* hi ve lo sinyalin üst ve alt sınırlarını iki kesir bitiyle tutar. */
    uint16_t hi, lo;
    /* Son seviye, son kenardan beri geçen örnek sayısı ve bit sınırı bilgisi. */
    uint8_t level, run, boundary;
    /* Son 16 bit, yerel olarak hesaplanan CRC ve vericiden gelen CRC. */
    uint16_t shift, expected, received;
    uint8_t bits, stage, pos, len;
    uint8_t payload[MAX_PAYLOAD];
    /* Tüketici çerçeveyi okuyunca ready alanını sıfırlar. */
    volatile uint8_t ready;
} mrx_t;

/* İlk örnekten önce seviye takibini ve eşzamanlama aramasını başlatır. */
void mrx_init(mrx_t *rx);
/* Zaman aralıklarını korumak için her örnekte bir kez, geliş sırasıyla çağrılır. */
void mrx_push(mrx_t *rx, uint16_t sample);

#endif

/* Verici kartın Manchester kodlayıcısı. Çerçeveyi bellekte hazırlar,
 * PB4/D12 çıkışına uygulanacak seviyeyi yarım bit sırasına göre verir. */
#ifndef MANCHESTER_TX_H
#define MANCHESTER_TX_H

#include <stdint.h>
#include "protocol.h"

/* Çerçeveyi tampona yazar ve bayt sayısını döndürür. Geçersiz uzunlukta sonuç 0'dır. */
unsigned mtx_frame(uint8_t *frame, const uint8_t *payload, unsigned len);
/* Sıfırdan başlayan yarım bit indisi için ışığın kapalı (0) veya açık (1) olduğunu bildirir. */
unsigned mtx_chip(const uint8_t *frame, unsigned index);

#endif

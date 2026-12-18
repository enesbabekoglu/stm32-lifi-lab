/* İki kartın UART (seri port) arayüzü. USART2, PA2'den gönderir, PA15'ten alır. */
#ifndef UART_H
#define UART_H

#include <stdint.h>

/* Seri portu ve kesmelerini etkinleştirir. */
void uart_init(void);
/* Okunacak bayt yoksa beklemeden -1 döndürür. */
int uart_get(void);
/* Bir baytı çıkış kuyruğuna ekler, gerekirse yer açılmasını bekler. */
void uart_put(uint8_t ch);
/* Metni sonlandıran sıfırı göndermeden yazar. */
void uart_str(const char *s);
/* İşaretsiz sayıyı onluk tabanda yazar. */
void uart_uint(uint32_t n);
/* 16 bitlik değeri baştaki sıfırları koruyarak onaltılık tabanda yazar. */
void uart_hex16(uint16_t n);

#endif

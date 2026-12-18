/* Verici ve alıcı için ortak saat ve zaman ölçümü.
 * İki kart da PB3 üzerindeki LD3 gösterge ışığını kullanır. */
#ifndef CLOCK_H
#define CLOCK_H

#include <stdint.h>

#define CPU_HZ 32000000u
/* Zamanlayıcılar ve seri port kurulmadan önce işlemci saatini ve pinleri hazırlar. */
void clock_init(void);
/* Süre ölçmek için iki okuma arasındaki farkı milisaniye cinsinden kullanırız. */
uint32_t millis(void);

#endif

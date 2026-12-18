/* Verici ve alıcı kartların UART (seri port) sürücüsü.
 * USART2, ST-LINK üzerinden bilgisayara sanal seri port olarak bağlanır.
 * PA2 gönderme (TX), PA15 alma (RX) ucudur. Ayar 115200 baud, 8N1
 * (8 veri biti, eşlik biti yok, 1 dur biti) şeklindedir. */
#include "stm32l0xx.h"
#include "clock.h"
#include "uart.h"

enum { BAUD = 115200, VCP_AF = 4, CAPACITY = 128 };
/* Her dizide yazma ve okuma indislerinin tek birer sahibi var.
 * Bir göz boş bırakılınca dolu ve boş durumları ayırt edilebilir. */
typedef struct {
    volatile uint8_t bytes[CAPACITY], head, tail;
} ring_t;
static ring_t in, out;

/* Son konumdan sonra başa dönerek aynı diziyi dairesel kuyruk olarak kullanır. */
static uint8_t next(uint8_t i)
{
    return (i + 1u) % CAPACITY;
}

/* Pinleri ve veri hızını ayarlar. Alma kesmesi hemen açılır, gönderme
 * kesmesi ise ancak kuyruğa ilk bayt eklendiğinde gerekir. */
void uart_init(void)
{
    /* RCC (sıfırlama ve saat denetimi) içinde USART2EN seri portun saatini açar.
     * USART2SEL sıfırken birinci çevre birimi veri yolunun saati (PCLK1) kullanılır. */
    RCC->APB1ENR |= RCC_APB1ENR_USART2EN;
    (void)RCC->APB1ENR;
    RCC->CCIPR &= ~RCC_CCIPR_USART2SEL; /* USART2 saati PCLK1. */

    /* AFR yazmaçlarında her iki pine de alternatif işlev 4 atanır.
     * MODER alanı 10 olduğunda pinleri bu işlev yönetir. */
    /* ST-LINK sanal seri portu PA2 (TX) ve PA15 (RX) üzerinde AF4.
     * RX boşta yüksek kalsın. TX iki seviyeyi de etkin sürsün. */
    GPIOA->AFR[0] = (GPIOA->AFR[0] & ~GPIO_AFRL_AFSEL2) |
                    ((uint32_t)VCP_AF << GPIO_AFRL_AFSEL2_Pos);
    GPIOA->AFR[1] = (GPIOA->AFR[1] & ~GPIO_AFRH_AFSEL15) |
                    ((uint32_t)VCP_AF << GPIO_AFRH_AFSEL15_Pos);
    /* PUPDR ile PA15'in yukarı çekme direncini aç. OT2'yi silerek PA2'yi
     * itme-çekme çıkışı yap. */
    GPIOA->PUPDR = (GPIOA->PUPDR & ~GPIO_PUPDR_PUPD15) | GPIO_PUPDR_PUPD15_0;
    GPIOA->OTYPER &= ~GPIO_OTYPER_OT_2;
    GPIOA->MODER = (GPIOA->MODER & ~(GPIO_MODER_MODE2 | GPIO_MODER_MODE15)) |
                   GPIO_MODER_MODE2_1 | GPIO_MODER_MODE15_1;

    /* 16 kat örnekleme, 8 veri biti, eşlik yok. CR2/CR3 reset
     * değerleri tek dur biti ve akış kontrolü kapalı anlamına gelir. */
    /* BRR için saat frekansını baud hızına bölüp en yakın tam sayıya yuvarla.
     * UE seri portu, TE vericiyi, RE alıcıyı, RXNEIE veri geldiğinde kesmeyi açar. */
    USART2->BRR = (CPU_HZ + BAUD / 2) / BAUD; /* 278 */
    USART2->CR1 = USART_CR1_UE | USART_CR1_TE | USART_CR1_RE | USART_CR1_RXNEIE;
    /* NVIC (kesme denetleyicisi) küçük öncelik numarasına önce hizmet verir.
     * Alıcıda DMA (doğrudan bellek erişimi) kesmesinin öncelik numarası 2'dir. */
    NVIC_SetPriority(USART2_IRQn, 1); /* TX zamanlayıcısından sonra, DMA'dan önce. */
    NVIC_EnableIRQ(USART2_IRQn);
}

/* Seri port ile kuyruklar arasında bayt taşır. Böylece ana döngü
 * her karakterin iletimi boyunca seri portu beklemek zorunda kalmaz. */
void USART2_IRQHandler(void)
{
    uint32_t flags = USART2->ISR;
    /* RXNE, okunacak bir bayt bulunduğunu gösterir. Kuyruk doluysa yeni
     * baytı atarak henüz okunmamış karakterlerin üzerine yazılmasını önle. */
    if (flags & USART_ISR_RXNE) {
        uint8_t ch = USART2->RDR; /* Okuma RXNE'yi temizler. */
        uint8_t n = next(in.head);
        if (n != in.tail) {
            in.bytes[in.head] = ch;
            in.head = n;
        }
    }
    /* Taşma, çerçeve ve gürültü bayrakları 1 yazılarak silinir. */
    if (flags & (USART_ISR_ORE | USART_ISR_FE | USART_ISR_NE))
        USART2->ICR = USART_ICR_ORECF | USART_ICR_FECF | USART_ICR_NCF;
    /* TXE, gönderme yazmacının boş olduğunu gösterir. TXEIE de açıksa
     * sıradaki baytı TDR'ye yazmak donanıma yeni veri sağlar. */
    if ((flags & USART_ISR_TXE) && (USART2->CR1 & USART_CR1_TXEIE)) {
        if (out.tail != out.head) {
            USART2->TDR = out.bytes[out.tail];
            out.tail = next(out.tail);
        }
        if (out.tail == out.head)
            USART2->CR1 &= ~USART_CR1_TXEIE; /* Boş kuyruk kesme üretmesin. */
    }
}

/* Giriş kuyruğundaki en eski baytı alır. Boş kuyruk için -1 değeri
 * kullanıldığından sıfır dahil her bayt geçerli veri olarak okunabilir. */
int uart_get(void)
{
    if (in.tail == in.head)
        return -1;
    uint8_t ch = in.bytes[in.tail];
    in.tail = next(in.tail);
    return ch;
}

/* Yalnız ana döngü çağırır. Kuyruk doluysa kesmeler açıkken bekler. */
/* Baytı kuyruğa ekler ve gönderme yazmacı boşaldığında kesme üretilmesini sağlar. */
void uart_put(uint8_t ch)
{
    uint8_t n = next(out.head);
    while (n == out.tail) {}
    out.bytes[out.head] = ch;
    out.head = n;
    USART2->CR1 |= USART_CR1_TXEIE;
}

/* Sonlandırıcı sıfıra kadar her karakteri aynı gönderme kuyruğuna ekler. */
void uart_str(const char *s)
{
    while (*s)
        uart_put((uint8_t)*s++);
}

/* Ona bölme en sağdaki basamağı önce verir. Basamakları sondan başa
 * okuyarak sayıyı doğru sırada yazdırır. Döngü sıfır için de bir kez çalışır. */
void uart_uint(uint32_t n)
{
    char digits[10];
    unsigned i = 0;
    do {
        digits[i++] = '0' + n % 10;
        n /= 10;
    } while (n);
    while (i)
        uart_put(digits[--i]);
}

/* Dörder bitlik grupları soldan sağa okuyarak dört onaltılık basamak yazar.
 * Böylece alınan ve hesaplanan denetim değerleri kolayca karşılaştırılır. */
void uart_hex16(uint16_t n)
{
    uart_str("0x");
    for (int shift = 12; shift >= 0; shift -= 4)
        uart_put("0123456789ABCDEF"[(n >> shift) & 15]);
}

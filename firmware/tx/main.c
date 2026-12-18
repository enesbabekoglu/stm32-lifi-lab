/* NUCLEO-L011K4 verici kartı, terminalden aldığı metni kızılötesi ışıkla gönderir.
 * PB4/D12, 2N2222A transistörünün bazını sürer. Yüksek seviye kızılötesi
 * LED'i (ışık yayan diyot) yakar. PB3 üzerindeki LD3 iletim boyunca yanar.
 * UART (seri port) bağlantısı USART2 üzerinden kurulur. Sanal seri port
 * PA2'den gönderir, PA15'ten alır ve 115200 baud, 8N1 ayarını kullanır
 * (8 veri biti, eşlik biti yok, 1 dur biti). */
#include "stm32l0xx.h"
#include "clock.h"
#include "uart.h"
#include "manchester_tx.h"

/* Çerçeve bayt olarak saklanır. Kesme her seferinde yalnız bir yarım bitin
 * çıkış değerini hazırlar. Böylece tüm ışık dizisi için ek bellek gerekmez. */
static uint8_t frame[MAX_FRAME];
static unsigned frame_size;
/* volatile, kesmenin değiştirebildiği busy değerinin her denetimde yeniden
 * okunmasını sağlar. busy sıfırlanana kadar çerçeve içeriği sabit kalır. */
static volatile unsigned index_next, chips;
static volatile uint32_t next_bsrr, finished;
static volatile unsigned busy;
/* started iletimin başlama anını, finished ise son ışık seviyesinin bitişini tutar. */
static uint32_t started;
static unsigned repeat;

/* GPIO (genel amaçlı giriş/çıkış) pinini ve TIM2 zamanlayıcısını hazırlar.
 * Sayaç ilk mesaj gelene kadar durur, böylece boşta ışık gönderilmez. */
static void tx_init(void)
{
    /* PB4 (D12) transistörün bazını sürer. Önce düşük düzeyi seçerek
     * açılışta ışık darbesini önle. Orta çıkış hızı 50 µs için yeterli. */
    /* BSRR yazmacındaki BR4 çıkışı sıfırlar. OT4 sıfırken çıkış itme-çekme
     * tipindedir. OSPEED4 hız alanını, MODE4 ise çıkış kipini belirler. */
    GPIOB->BSRR = GPIO_BSRR_BR_4;
    GPIOB->OTYPER &= ~GPIO_OTYPER_OT_4;
    GPIOB->OSPEEDR = (GPIOB->OSPEEDR & ~GPIO_OSPEEDER_OSPEED4) | GPIO_OSPEEDER_OSPEED4_0;
    GPIOB->MODER = (GPIOB->MODER & ~GPIO_MODER_MODE4) | GPIO_MODER_MODE4_0;

    /* RCC (sıfırlama ve saat denetimi) içindeki TIM2EN zamanlayıcı saatini açar.
     * Yazmacı geri okumak, TIM2'ye erişmeden önce saatin açılmasına zaman tanır. */
    /* TIM2 her yarım bit için bir kez taşar. 32 MHz / 1600 = 20 kHz.
     * UG ile önbölücüyü yükle, oluşan yapay güncelleme bayrağını sil. */
    RCC->APB1ENR |= RCC_APB1ENR_TIM2EN;
    (void)RCC->APB1ENR;
    /* Önbölücü PSC = 0 iken sayaç her saat darbesinde bir ilerler.
     * Sayım 0'dan başladığı için ARR değeri gereken darbe sayısından bir eksiktir.
     * Varsayılan 10 kbit/s hızında ARR = 1599 olur. Bir yarım bit 50 µs sürer. */
    TIM2->PSC = 0;
    TIM2->ARR = CPU_HZ / (2 * LIFI_BITRATE) - 1;
    TIM2->EGR = TIM_EGR_UG;
    TIM2->SR = 0;
    /* UIE her güncellemede kesme ister. NVIC (kesme denetleyicisi) bu isteği
     * en yüksek öncelikle işler. Işık geçişlerinin zamanını bu kesme belirler. */
    TIM2->DIER = TIM_DIER_UIE;
    NVIC_SetPriority(TIM2_IRQn, 0); /* UART kesmesi ışık kenarını geciktirmesin. */
    NVIC_EnableIRQ(TIM2_IRQn);
}

/* Manchester kodlayıcısının verdiği seviyeyi tek yazma işlemine dönüştürür.
 * BSRR'ye BS4 yazmak PB4'ü atomik olarak 1, BR4 yazmak 0 yapar. */
static uint32_t led_word(unsigned i)
{
    return mtx_chip(frame, i) ? GPIO_BSRR_BS_4 : GPIO_BSRR_BR_4;
}

/* Önce hazır seviyeyi çıkışa verir, ardından bir sonraki yarım biti hesaplar.
 * Böylece hesap süresindeki değişimler ışığın geçiş anını etkilemez. */
void TIM2_IRQHandler(void)
{
    /* İlk yazma sabit gecikmeli. BSRR diğer pinleri değiştirmez. */
    GPIOB->BSRR = next_bsrr;
    TIM2->SR = 0; /* Sadece güncelleme kesmesi açık. */
    unsigned i = index_next;
    if (i > chips) {
        /* Son yarım bit tam süre kaldı, bu kesmede LED kapandı. */
        /* CEN bitini temizleyerek sayacı durdur. BR3 ile kart göstergesini
         * söndür ve tamponu serbest bırakmadan önce bitiş zamanını kaydet. */
        TIM2->CR1 = 0;
        GPIOB->BSRR = GPIO_BSRR_BR_3;
        finished = millis();
        busy = 0;
    } else {
        /* i yarım bit sayısına ulaştığında çerçevenin sonuna geldik.
         * Bir sonraki kesme için ışığı söndürecek yazma değerini hazırla. */
        next_bsrr = i == chips ? GPIO_BSRR_BR_4 : led_word(i);
        index_next = i + 1;
    }
}

/* Bellekteki çerçeveyi baştan gönderir. İlk kesmenin yükünü azaltmak için
 * ilk yarım bitin seviyesini zamanlayıcıyı başlatmadan hesaplar. */
static void start_frame(void)
{
    /* Her bayt için 8 bitin her birinde iki yarım bit, toplam 16 yarım bit gönderilir. */
    chips = frame_size * 16;
    next_bsrr = led_word(0);
    index_next = 1;
    busy = 1;
    started = millis();
    /* BS3 ile göstergeyi yak. CNT sayacını sıfırla ve CEN ile sayımı başlat.
     * İlk ışık seviyesi bir tam sayaç dönemi sonra kesmede uygulanır. */
    GPIOB->BSRR = GPIO_BSRR_BS_3;
    TIM2->CNT = 0;
    TIM2->CR1 = TIM_CR1_CEN;
}

/* Derleme sırasında seçilen veri hızını terminalde kbit/s birimiyle gösterir. */
static void rate(void)
{
    uart_uint(LIFI_BITRATE / 1000);
    uart_str(" kbit/s");
}

/* Önceki iletimden sonra yeni çerçeveyi kurar ve gönderimi başlatır.
 * Zamanlayıcı ışığı sürerken ana döngü iletim bilgilerini terminale yazar. */
static void send_text(const uint8_t *text, unsigned len)
{
    /* Kesme bitene dek ortak çerçeveye dokunma. Bir ilave SysTick
     * aralığı, zaman damgasının yuvarlanmasına karşın en az 5 ms sağlar. */
    while (busy || (frame_size && millis() - finished <= GAP_MS))
        __WFI();
    frame_size = mtx_frame(frame, text, len);
    start_frame();
    /* Kısa mesaj da iletilir. Ödevdeki en az 10 karakter koşulu için uyarı verilir. */
    if (len < 10)
        uart_str("Not: odev en az 10 karakter istiyor\r\n");
    /* Süreye önsöz, eşzamanlama, uzunluk ve CRC (döngüsel artıklık denetimi)
     * de dahildir. Bit sayısını bit hızına bölmek saniyeyi verir. 10000 çarpanı
     * ile süreyi milisaniyenin onda biri cinsinden tam sayıyla hesaplarız. */
    unsigned bits = frame_size * 8;
    unsigned tenths = bits * 10000u / LIFI_BITRATE;
    uart_str("[TX] ");
    uart_uint(len);
    uart_str(" karakter -> ");
    uart_uint(frame_size);
    uart_str(" bayt cerceve, ");
    uart_uint(bits);
    uart_str(" bit, ");
    uart_uint(tenths / 10);
    uart_put('.');
    uart_uint(tenths % 10);
    uart_str(" ms @ ");
    rate();
    uart_str(" (Manchester, IEEE 802.3)\r\n");
}

/* Komutun tamamını karşılaştırır. İki dizinin aynı anda bitmesi gerektiğinden
 * komutla başlayan uzun bir metin yanlışlıkla komut olarak çalışmaz. */
static int matches(const uint8_t *line, const char *cmd)
{
    while (*cmd && *line == (uint8_t)*cmd) {
        ++line;
        ++cmd;
    }
    return !*cmd && !*line;
}

/* Enter ile tamamlanan satırı yorumlar. Tanınan komutları kartta işler,
 * diğer satırları alıcıya gönderilecek metin olarak kullanır. */
static void submit(uint8_t *line, unsigned len)
{
    static const uint8_t test[] = "STM32 Li-Fi test 0123456789";
    if (!len)
        return;
    /* Uzunluğu sınırladıktan sonra ayrılan son konuma dizinin bitiş işaretini yaz.
     * Bu sıfır, gönderilecek veri uzunluğuna dahil edilmez. */
    if (len > MAX_PAYLOAD) {
        len = MAX_PAYLOAD;
        uart_str("Uyari: ilk 64 bayt gonderilecek.\r\n");
    }
    line[len] = 0;
    if (matches(line, "/yardim")) {
        uart_str("Metin + Enter (1-64 bayt)\r\n/test ornek gonder\r\n"
                 "/tekrar son mesaji 100 ms arayla tekrarla/durdur\r\n/hiz bit hizini goster\r\n");
    } else if (matches(line, "/hiz")) {
        rate();
        uart_str("\r\n");
    } else if (matches(line, "/tekrar")) {
        /* Tekrar sırasında son çerçeve olduğu gibi kullanılır. İlk iletimden
         * önce bellekte geçerli bir çerçeve bulunmaz. */
        if (!frame_size) {
            uart_str("Once bir mesaj gonderin.\r\n");
            return;
        }
        repeat ^= 1;
        uart_str(repeat ? "Tekrar acik (100 ms).\r\n" : "Tekrar kapali.\r\n");
    } else if (matches(line, "/test")) {
        /* Sabit metnin sonundaki sıfırı dışarıda bırak. */
        send_text(test, sizeof test - 1);
    } else {
        send_text(line, len);
    }
}

/* Önce saat ve pinleri, sonra seri portu ve vericiyi kurar. Ana döngü
 * terminal girişini okur ve tekrar açıksa yeni iletimin zamanını denetler. */
int main(void)
{
    clock_init();
    uart_init();
    tx_init();
    uart_str("\r\n[TX] Li-Fi PB4/D12, ");
    rate();
    uart_str(". Metin + Enter veya /yardim\r\n");

    uint8_t line[MAX_PAYLOAD + 1];
    unsigned len = 0, last_cr = 0;
    for (;;) {
        /* İki başlangıç arasında en az 100 ms geçmeli. Ayrıca önceki
         * çerçevenin bitmesi ve sessizlik süresinin dolması gerekir. */
        if (repeat && !busy && millis() - started >= 100 && millis() - finished > GAP_MS)
            start_frame();
        int c = uart_get();
        if (c < 0) {
            /* Karakter yokken işlemci bir sonraki kesmeye kadar uyur. */
            __WFI();
            continue;
        }
        /* Bazı terminaller Enter için art arda satır başı ve yeni satır gönderir.
         * Bu ikiliyi tek satır sonu saymak aynı komutun iki kez işlenmesini önler. */
        if (c == '\r' || c == '\n') {
            if (!(last_cr && c == '\n')) {
                uart_str("\r\n");
                submit(line, len);
                len = 0;
            }
        } else if (c == '\b' || c == 0x7f) {
            /* İmleci geri al, son karakterin üzerine boşluk yaz ve tekrar geri dön. */
            if (len) {
                --len;
                uart_str("\b \b");
            }
        } else if (c >= ' ') {
            /* Kesilen kısmı saymak silme tuşunun doğru çalışmasını sağlar. */
            if (len < MAX_PAYLOAD)
                line[len] = (uint8_t)c;
            ++len;
            uart_put((uint8_t)c);
        }
        last_cr = c == '\r';
    }
}

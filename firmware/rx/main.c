/* NUCLEO-L011K4 alıcı kartı, PA0/A0 ucundaki gerilimi ADC (analog-dijital
 * çevirici) ile örnekler. DMA (doğrudan bellek erişimi) sonuçları belleğe taşır.
 * CRC (döngüsel artıklık denetimi) doğruysa PB3'teki LD3 göstergesi yanar.
 * UART (seri port) için USART2 sanal seri portu kullanılır. PA2 gönderme,
 * PA15 alma ucudur. Ayar 115200 baud, 8N1 (8 veri biti, eşlik yok, 1 dur biti). */
#include "stm32l0xx.h"
#include "clock.h"
#include "uart.h"
#include "manchester_rx.h"

/* 12 bitlik ölçüm 0 ile 4095 arasındadır. Gerilim hesabında referans 3,3 V alınır.
 * Tamponun bir yarısı dolarken diğer yarısını işlemci okur. */
enum { HALF = 32, BUFFER_SIZE = 2 * HALF, ADC_MAX = 4095, VREF_MV = 3300 };
static volatile uint16_t samples[BUFFER_SIZE];
static mrx_t decoder;
/* Kesme, tepe-tepe genliğini ve son bloğun ortalamasını ana döngüye aktarır. */
static volatile uint32_t peak, mean;
static uint32_t ok, bad;

/* Tamponun tamamlanan yarısını Manchester çözücüsüne verir.
 * Aynı geçişte en küçük, en büyük ve ortalama örnek değerlerini bulur. */
static void process(unsigned first)
{
    unsigned high = 0, low = ADC_MAX, sum = 0;
    /* DMA öteki yarıya yazarken 32 örneği sırayla çözmek için 200 µs var.
     * Seri port işlemleri ana döngüye bırakılır. Ortalama tam sayılarla hesaplanır. */
    for (unsigned i = first; i < first + HALF; ++i) {
        unsigned x = samples[i];
        if (x < low) low = x;
        if (x > high) high = x;
        sum += x;
        mrx_push(&decoder, x);
    }
    /* 200 µs içindeki salınımı ölçmek 100 Hz ortam etkisini sınırlar.
     * Her bir saniyelik ölçüm aralığında en büyük farkı tut ki kısa iletim de görülsün. */
    static unsigned blocks;
    if (!blocks || high - low > peak)
        peak = high - low;
    /* Saniyedeki örnek sayısını blok boyuna bölünce bir saniyedeki blok sayısı bulunur.
     * Sayaç sıfırlandıktan sonra ilk blok yeni aralığın başlangıç değerini verir. */
    if (++blocks == SAMPLE_HZ / HALF)
        blocks = 0;
    mean = sum / HALF;
}

/* DMA kanalının kesme bayraklarından hangi yarının hazır olduğunu belirler.
 * İlgili bayrağı temizledikten sonra yalnız dolan yarıyı işler. */
void DMA1_Channel1_IRQHandler(void)
{
    /* ISR'de HTIF1 ilk yarının, TCIF1 tüm tamponun dolduğunu gösterir.
     * IFCR'de karşılık gelen bite 1 yazmak bekleyen kesmeyi temizler. */
    uint32_t flags = DMA1->ISR;
    if (flags & DMA_ISR_HTIF1) {
        DMA1->IFCR = DMA_IFCR_CHTIF1;
        process(0);
    }
    if (flags & DMA_ISR_TCIF1) {
        DMA1->IFCR = DMA_IFCR_CTCIF1;
        process(HALF);
    }
}

/* TIM2 zamanlayıcısını, ADC'yi ve DMA'yı aynı örnekleme hızında çalışacak şekilde kurar.
 * Tetikler donanımdan geldiği için ana döngünün süresi örnek aralığını belirlemez. */
static void rx_init(void)
{
    mrx_init(&decoder);
    /* PA0/A0 analog giriş. Çekme dirençleri 1 kΩ/1 nF katını yüklemesin. */
    GPIOA->PUPDR &= ~GPIO_PUPDR_PUPD0;
    GPIOA->MODER |= GPIO_MODER_MODE0;
    /* RCC (sıfırlama ve saat denetimi) içindeki DMA1EN, ADC1EN ve TIM2EN
     * bitleri ilgili birimlerin saatlerini açar. Son yazmaç geri okunur. */
    RCC->AHBENR |= RCC_AHBENR_DMA1EN;
    RCC->APB2ENR |= RCC_APB2ENR_ADC1EN;
    RCC->APB1ENR |= RCC_APB1ENR_TIM2EN;
    (void)RCC->APB1ENR;

    /* Önbölücü PSC = 0 iken sayaç her saat darbesinde bir artar. ARR = 199 ile
     * 0'dan 199'a kadar sayar. Tetik çıkışında (TRGO) iki darbe arası 6,25 µs'dir. */
    /* 32 MHz / 200 = 160 kHz. UG önce yapılır, böylece ilk gerçek
     * tetik sayacın taşmasıdır. MMS=010 güncellemeyi TRGO'ya bağlar. */
    TIM2->PSC = 0;
    TIM2->ARR = CPU_HZ / SAMPLE_HZ - 1;
    TIM2->EGR = TIM_EGR_UG;
    TIM2->SR = 0;
    TIM2->CR2 = TIM_CR2_MMS_1;

    /* CKMODE, ADC saatini çevre birimi saatinden (PCLK) türetir. */
    /* Reset sonrası ADEN=0. CKMODE=01 ile PCLK/2 = 16 MHz.
     * Regülatöre en az 10 µs ver. DMA kapalıyken kalibrasyon sonucu
     * örnek dizisine karışmaz. ADCAL donanım tarafından sıfırlanır. */
    ADC1->CFGR2 = ADC_CFGR2_CKMODE_0;
    ADC1->CFGR1 = 0;
    /* ADVREGEN iç gerilim regülatörünü açar. ADCAL kalibrasyonu başlatır. */
    ADC1->CR = ADC_CR_ADVREGEN;
    for (unsigned i = 0; i < CPU_HZ / 100000u; ++i)
        __NOP();
    ADC1->CR |= ADC_CR_ADCAL;
    while (ADC1->CR & ADC_CR_ADCAL) {}

    /* CHSEL0 ile PA0'a bağlı kanal seçilir. SMP örnekleme süresini belirler. */
    /* IN0, 19,5 çevrim örnekleme + 12,5 çevrim dönüşüm = 2 µs.
     * 12 bit, sağa dayalı, her TIM2_TRGO yükselen kenarında tek dönüşüm.
     * DMACFG ile ADC de halka boyunca istek göndermeye devam eder. */
    ADC1->CHSELR = ADC_CHSELR_CHSEL0;
    ADC1->SMPR = ADC_SMPR_SMP_2;
    /* EXTSEL tetik kaynağını, EXTEN etkin kenarı seçer. DMAEN her dönüşüm
     * sonunda sonucun belleğe aktarılması için istek oluşturur.
     * Saniyede 160 bin örnek (160 kS/s) alınır. 10 kbit/s hızında 50 µs
     * süren her yarım bite 8 örnek düşer. */
    ADC1->CFGR1 = ADC_CFGR1_EXTSEL_1 | ADC_CFGR1_EXTEN_0 |
                  ADC_CFGR1_DMAEN | ADC_CFGR1_DMACFG;

    /* DMA1 kanal 1 seçim kodu 0000 = ADC. Kaynak sabit, hedef artar.
     * İki uç da 16 bit. Yüksek öncelik, dairesel kip, yarım ve tam kesme. */
    DMA1_CSELR->CSELR &= ~DMA_CSELR_C1S;
    /* CPAR, ADC veri yazmacının adresidir. CMAR dizinin başlangıcını,
     * CNDTR ise bir turda aktarılacak örnek sayısını gösterir. */
    DMA1_Channel1->CPAR = (uint32_t)&ADC1->DR;
    DMA1_Channel1->CMAR = (uint32_t)samples;
    DMA1_Channel1->CNDTR = BUFFER_SIZE;
    /* PSIZE ve MSIZE aktarım genişliklerini belirler. MINC bellek adresini
     * ilerletir, CIRC tampon sonunda başa döner. PL önceliği belirler.
     * HTIE yarım aktarım, TCIE tam aktarım kesmesini açar. */
    DMA1_Channel1->CCR = DMA_CCR_PSIZE_0 | DMA_CCR_MSIZE_0 | DMA_CCR_MINC |
                         DMA_CCR_CIRC | DMA_CCR_PL_1 | DMA_CCR_HTIE | DMA_CCR_TCIE;
    /* CGIF1 ile kanalın eski bayraklarını sil. NVIC (kesme denetleyicisi)
     * üzerinden kesmeyi açtıktan sonra EN bitiyle DMA kanalını etkinleştir. */
    DMA1->IFCR = DMA_IFCR_CGIF1;
    NVIC_SetPriority(DMA1_Channel1_IRQn, 2);
    NVIC_EnableIRQ(DMA1_Channel1_IRQn);
    DMA1_Channel1->CCR |= DMA_CCR_EN;

    /* Kalibrasyon bitiminden itibaren gereken iki ADC çevrimi geçti.
     * Hazır bayrağına 1 yazarak temizle. ADSTART ile tetiği beklemeye
     * başla. Zamanlayıcı en son çalışır, ilk örnek de DMA'ya gider. */
    ADC1->ISR = ADC_ISR_EOCAL | ADC_ISR_ADRDY;
    /* EOCAL kalibrasyonun bittiğini, ADRDY dönüştürücünün hazır olduğunu gösterir.
     * ADEN ile ADC'yi aç, ADRDY yeniden yükselince tetiği kur. CEN sayacı başlatır. */
    ADC1->CR |= ADC_CR_ADEN;
    while (!(ADC1->ISR & ADC_ISR_ADRDY)) {}
    ADC1->CR |= ADC_CR_ADSTART;
    TIM2->CR1 = TIM_CR1_CEN;
}

/* ADC değerini milivolta çevirir. Bölme işleminden önce paya bölenin
 * yarısını eklemek sonucu en yakın tam milivolta yuvarlar. */
static unsigned mv(unsigned value)
{
    return (value * VREF_MV + ADC_MAX / 2) / ADC_MAX;
}

/* Terminalden istenince genliği, ortalama gerilimi ve çerçeve sayılarını gösterir.
 * Genlik için çözücüyle aynı alt sınırı kullanır. */
static void stats(void)
{
    unsigned span = peak;
    uart_str("[RX] Genlik ");
    uart_uint(mv(span));
    uart_str(" mV p-p, ortalama ");
    uart_uint(mv(mean));
    uart_str(" mV, OK ");
    uart_uint(ok);
    uart_str(", CRC hatasi ");
    uart_uint(bad);
    if (span < MRX_MIN_SPAN)
        uart_str(", sinyal yok");
    uart_str("\r\n");
}

/* Kesmenin hazırladığı çerçeveyi terminale yazar. Geçerli bir çerçevede
 * göstergeyi yakar, hata durumunda hesaplanan ve gelen CRC değerlerini gösterir. */
int main(void)
{
    clock_init();
    uart_init();
    rx_init();
    uart_str("\r\n[RX] Li-Fi PA0/A0, 160 kS/s, ");
    uart_uint(LIFI_BITRATE / 1000);
    uart_str(" kbit/s. Istatistik icin s\r\n");
    unsigned lit = 0;
    uint32_t since = 0;
    for (;;) {
        unsigned ready = decoder.ready;
        if (ready) {
            /* Kesme ready sıfırlanana dek teslim edilen alanları korur.
             * Bellek bariyerleri okumanın bu aralıkta kalmasını sağlar. */
            __DMB();
            if (ready == MRX_OK) {
                ++ok;
                /* GPIO (genel amaçlı giriş/çıkış) portunun BSRR yazmacında BS3
                 * yalnız PB3'ü atomik olarak 1 yapar. Diğer pinler etkilenmez. */
                GPIOB->BSRR = GPIO_BSRR_BS_3;
                lit = 1;
                since = millis();
                uart_str("[RX] (");
                uart_uint(decoder.len);
                uart_str(" bayt, CRC OK) ");
                /* Çerçevede metin sonlandırıcısı yoktur. Tam olarak len bayt yaz. */
                for (unsigned i = 0; i < decoder.len; ++i)
                    uart_put(decoder.payload[i]);
            } else {
                ++bad;
                uart_str("[RX] CRC hatasi (beklenen ");
                uart_hex16(decoder.expected);
                uart_str(", gelen ");
                uart_hex16(decoder.received);
                uart_put(')');
            }
            /* Çözücü ancak ready boşaldıktan sonra aynı tampona yeni bir çerçeve yazar. */
            __DMB();
            decoder.ready = MRX_EMPTY;
            uart_str("\r\n");
        }
        /* Bekleme döngüsü kurmadan süreyi izle. 5 ms dolunca BR3 ile PB3'ü sıfırla. */
        if (lit && millis() - since >= 5) {
            GPIOB->BSRR = GPIO_BSRR_BR_3;
            lit = 0;
        }
        int c = uart_get();
        if (c == 's' || c == 'S')
            stats();
        /* İşlemci kesme beklerken zamanlayıcı, ADC ve DMA çalışmayı sürdürür. */
        __WFI();
    }
}

/* Verici ve alıcı kartların 32 MHz sistem saatini ve milisaniye sayacını kurar.
 * GPIO (genel amaçlı giriş/çıkış) portlarından A ve B'yi etkinleştirir.
 * PB3, her iki kartta da LD3 gösterge ışığını sürer. */
#include "stm32l0xx.h"
#include "clock.h"

uint32_t SystemCoreClock;
static volatile uint32_t ticks;

/* VTOR, kesme vektör tablosunun Flash belleğin başında olduğunu bildirir. */
/* ST başlangıç kodu bu işlevi RAM'i hazırlamadan önce çağırır. */
void SystemInit(void)
{
    SCB->VTOR = FLASH_BASE;
}

/* -nostdlib ile yalnız C kullanıyoruz, çağrılacak kurucu yok. */
void __libc_init_array(void) {}

/* Sistem zamanlayıcısı (SysTick) her milisaniyede bu kesmeyle sayacı ilerletir. */
void SysTick_Handler(void)
{
    ++ticks;
}

/* Ana döngü ve kesmeler aynı sayacı okuyarak geçen süreyi ölçebilir. */
uint32_t millis(void)
{
    return ticks;
}

/* Saat hızını artırmadan önce besleme ve bellek erişim sürelerini ayarlar.
 * RCC (sıfırlama ve saat denetimi) üzerinden saat kaynaklarını sırayla devreye alır. */
void clock_init(void)
{
    /* MSI (çok frekanslı iç osilatör) ilk saat kaynağıdır. PWREN güç biriminin saatini açar. */
    /* Reset sonrası MSI ile çalışırken çekirdek gerilimini 32 MHz'e
     * uygun Range 1'e al. Saat açıldıktan sonra kayıt erişimini bekle. */
    RCC->APB1ENR |= RCC_APB1ENR_PWREN;
    (void)RCC->APB1ENR;
    /* VOS gerilim aralığını seçer. VOSF sıfırlanana kadar gerilim değişimi sürer. */
    while (PWR->CSR & PWR_CSR_VOSF) {}
    PWR->CR = (PWR->CR & ~PWR_CR_VOS) | PWR_CR_VOS_0;
    while (PWR->CSR & PWR_CSR_VOSF) {}

    /* HSION, HSI (yüksek hızlı iç osilatör) kaynağını açar. HSIRDY hazır olduğunu bildirir. */
    /* Dahili 16 MHz kaynağı bölmeden kullan. Flash erişimini hız
     * artışından önce bir bekleme çevrimine ayarla ve geri oku. */
    RCC->CR = (RCC->CR & ~RCC_CR_HSIDIVEN) | RCC_CR_HSION;
    while (!(RCC->CR & RCC_CR_HSIRDY)) {}
    /* LATENCY bekleme süresini seçer, PRFTEN komutların önceden okunmasını sağlar. */
    FLASH->ACR |= FLASH_ACR_LATENCY | FLASH_ACR_PRFTEN;
    while (!(FLASH->ACR & FLASH_ACR_LATENCY)) {}

    /* PLL (faz kilitlemeli döngü) giriş saatini çarpıp böler. HPRE ana veri yolunun (AHB),
     * PPRE1 ve PPRE2 çevre birimi veri yollarının (APB) saat bölücülerini belirler. */
    /* PLL kapalıyken 16 × 4 / 2 = 32 MHz. AHB ve iki APB'de bölme yok,
     * böylece TIM2, USART2 ve işlemcinin saatleri birbirine eşit. */
    RCC->CR &= ~RCC_CR_PLLON;
    while (RCC->CR & RCC_CR_PLLRDY) {}
    RCC->CFGR = (RCC->CFGR & ~(RCC_CFGR_PLLSRC | RCC_CFGR_PLLMUL | RCC_CFGR_PLLDIV |
                                RCC_CFGR_HPRE | RCC_CFGR_PPRE1 | RCC_CFGR_PPRE2)) |
                RCC_CFGR_PLLSRC_HSI | RCC_CFGR_PLLMUL4 | RCC_CFGR_PLLDIV2;
    /* PLLON ile döngüyü başlat. Kilitlenince SW ile sistem saatini değiştir,
     * SWS alanından geçişi doğrula. Bundan sonra sayaçlar yeni hızla kurulabilir. */
    RCC->CR |= RCC_CR_PLLON;
    while (!(RCC->CR & RCC_CR_PLLRDY)) {}
    RCC->CFGR = (RCC->CFGR & ~RCC_CFGR_SW) | RCC_CFGR_SW_PLL;
    while ((RCC->CFGR & RCC_CFGR_SWS) != RCC_CFGR_SWS_PLL) {}
    SystemCoreClock = CPU_HZ;
    SysTick_Config(CPU_HZ / 1000u); /* 1 ms, en düşük kesme önceliği. */

    /* İki kartta da PA uçları kullanılıyor. PB3 aktif yüksek LD3'ü
     * ilk anda söndürüp ardından itme-çekme çıkışı yapıyoruz. */
    RCC->IOPENR |= RCC_IOPENR_IOPAEN | RCC_IOPENR_IOPBEN;
    (void)RCC->IOPENR;
    /* IOPAEN ve IOPBEN port saatlerini açar. BSRR'deki BR3 yalnız PB3'ü sıfırlar.
     * OT3 = 0 itme-çekme tipini, MODE3 = 01 çıkış kipini seçer. */
    GPIOB->BSRR = GPIO_BSRR_BR_3;
    GPIOB->OTYPER &= ~GPIO_OTYPER_OT_3;
    GPIOB->MODER = (GPIOB->MODER & ~GPIO_MODER_MODE3) | GPIO_MODER_MODE3_0;
}

/* Alıcı kartta PA0/A0 girişinden alınan ADC (analog-dijital çevirici) örneklerini çözer.
 * Işık seviyesindeki değişimlere göre karar eşiğini ayarlar. Kenarlar arasındaki
 * süreden bitleri bulur, ardından CRC-16 (döngüsel artıklık denetimi) ile çerçeveyi sınar. */
#include "manchester_rx.h"
#include "crc16.h"

/* Eşzamanlama sözcüğünden sonra uzunluk, veri ve iki CRC baytı beklenir. */
enum { SEARCH, LENGTH, DATA, CRC_HIGH, CRC_LOW };
/* İki kesir biti zayıf sinyallerde her adımda tam bir ADC sayımına
 * yuvarlamaktan doğan aşırı zarf sönümünü azaltır. 4095 × 4, 16 bite sığar. */
enum { SCALE = 4, MIN_HYST = 12 * SCALE, DECAY = 4 * CHIP_SAMPLES };

/* Alt sınırı en büyük, üst sınırı en küçük değerden başlatır.
 * Böylece ilk örnek her iki sınırı da doğrudan belirler. */
void mrx_init(mrx_t *rx)
{
    rx->lo = 4095 * SCALE;
    rx->hi = rx->level = rx->run = rx->boundary = 0;
    rx->shift = rx->bits = rx->stage = rx->pos = 0;
    rx->ready = MRX_EMPTY;
}

/* Bit sınırı bilgisini ve birikmiş bitleri silerek eşzamanlama aramasına döner.
 * Işık seviyelerini ve ana döngünün henüz okumadığı sonucu korur. */
static void unlock(mrx_t *rx)
{
    rx->boundary = rx->shift = rx->stage = 0;
}

/* Yalnız bit ortasındaki geçişleri veriye çevirir. IEEE 802.3 kuralında
 * bit değeri, geçişten hemen sonraki seviyeye eşittir. */
static void mid_bit(mrx_t *rx)
{
    /* Yükselen kenarın yeni seviyesi 1, düşeninki 0. */
    rx->shift = (uint16_t)((rx->shift << 1) | rx->level);
    if (rx->stage == SEARCH) {
        /* Son 16 biti her yeni bitte 0x2DD4 ile karşılaştır. Önceki çerçeve
         * okunana kadar yeni bir çerçevenin aynı tamponu kullanmasına izin verme. */
        if (rx->shift == SYNC_WORD && !rx->ready) {
            rx->stage = LENGTH;
            rx->bits = 0;
        }
        return;
    }
    /* Eşzamanlamadan sonra her sekiz bitte bir, alt sekiz bit yeni baytı verir. */
    if (++rx->bits != 8)
        return;
    rx->bits = 0;
    uint8_t byte = (uint8_t)rx->shift;
    switch (rx->stage) {
    case LENGTH:
        /* Boş veya tampona sığmayan çerçeveyi veri yazmadan bırak. */
        if (!byte || byte > MAX_PAYLOAD) {
            unlock(rx);
            return;
        }
        rx->len = byte;
        /* Vericiyle aynı sırayı izle. CRC hesabına önce uzunluk, sonra veri girer. */
        rx->expected = crc16_update(CRC_INIT, byte);
        rx->pos = 0;
        rx->stage = DATA;
        break;
    case DATA:
        rx->payload[rx->pos++] = byte;
        rx->expected = crc16_update(rx->expected, byte);
        if (rx->pos == rx->len)
            rx->stage = CRC_HIGH;
        break;
    case CRC_HIGH:
        /* Önce gelen yüksek baytı sola kaydırarak düşük bayta yer aç. */
        rx->received = (uint16_t)byte << 8;
        rx->stage = CRC_LOW;
        break;
    case CRC_LOW:
        rx->received |= byte;
        /* Ana döngü, ready üzerinden hem başarıyı hem de CRC uyuşmazlığını görür. */
        rx->ready = rx->expected == rx->received ? MRX_OK : MRX_BAD_CRC;
        unlock(rx);
        break;
    }
}

/* Her örnekte alt ve üst seviyeleri günceller, iki geçiş arasındaki örnekleri sayar.
 * 10 kbit/s hızında yarım bit 50 µs sürer. Saniyede 160 bin örnekle bu süre 8 örnektir. */
void mrx_push(mrx_t *rx, uint16_t sample)
{
    /* Tepeye anında çık, aksi yönde iki bitlik zaman sabitiyle yaklaş.
     * Yukarı yuvarlama sessizlikte son birkaç sayımın da sönmesini sağlar. */
    int x = sample * SCALE, hi = rx->hi, lo = rx->lo;
    /* Yeni bir tepe hi'yi, yeni bir dip lo'yu hemen değiştirir. Aradaki
     * örneklerde iki sınır da yavaşça x'e yaklaşarak ortam ışığını izler. */
    hi = x >= hi ? x : hi - (hi - x + DECAY - 1) / DECAY;
    lo = x <= lo ? x : lo + (x - lo + DECAY - 1) / DECAY;
    rx->hi = hi;
    rx->lo = lo;
    int span = hi - lo;
    /* Geçerli Manchester dizisinde en geç iki yarım bitte bir kenar görülür.
     * Sayacı üç yarım bitte durdurmak uzun sessizliklerde taşmayı önler. */
    if (rx->run < 3 * CHIP_SAMPLES)
        ++rx->run;
    /* Genlik çok küçükse gürültüyü veri sayma. Uzun süre kenar yoksa
     * bitlerin zamanlaması da kaybolmuştur. Her iki durumda yeniden eşzamanlan. */
    if (span < MRX_MIN_SPAN * SCALE) {
        unlock(rx);
        return;
    }
    if (rx->run == 3 * CHIP_SAMPLES)
        unlock(rx);

    /* Histerezis gürültünün fazladan kenar üretmesini önler. */
    int h = span / 8;
    if (h < MIN_HYST)
        h = MIN_HYST;
    /* Karar eşiği iki sınırın ortasıdır. Yükseliş için mid + h, düşüş için
     * mid - h gerekir. Arada eski seviye korunur. h, genliğin sekizde biri
     * kadardır ve 12 ADC sayımının altına inmez. */
    int mid = (hi + lo) / 2;
    if (rx->level ? x > mid - h : x < mid + h)
        return;
    rx->level ^= 1;
    /* Geçiş anında ölçümü sakla ve bir sonraki aralığı saymaya başla. */
    unsigned run = rx->run;
    rx->run = 0;

    /* Kısa aralığın nominal süresi yarım bit, uzun aralığınki bir bittir. */
    /* ±%40 pencereleri. Uzun aralık daima bit ortasında biter.
     * İki kısa aralığın ilki sınır, ikincisi yeni bitin ortasıdır. */
    if (run >= (6 * CHIP_SAMPLES + 9) / 10 && run <= 14 * CHIP_SAMPLES / 10) {
        rx->boundary ^= 1;
        if (rx->boundary)
            return;
    } else if (run >= (12 * CHIP_SAMPLES + 9) / 10 && run <= 28 * CHIP_SAMPLES / 10) {
        rx->boundary = 0;
    } else {
        /* Süre iki aralığa da uymuyorsa bu kenardan güvenilir bir bit çıkarılamaz. */
        unlock(rx);
        return;
    }
    mid_bit(rx);
}

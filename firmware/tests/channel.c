/* Bu dosya yalnız bilgisayarda derlenir. Verici ve çözücü karttaki C kodudur. */
#include "protocol.h"
#include "crc16.h"
#include "manchester_tx.h"
#include "manchester_rx.h"
#include <math.h>
#include <stdint.h>
#include <stdio.h>
#include <string.h>

enum { SUBSTEPS = 16, IDLE = SAMPLE_HZ / 200, NORMAL = 400, STRESS = 64 };
static const double tau = 6.283185307179586, noise_rms = 0.003;
static uint32_t seed = 0xb17f011u;

/* Tekrarlanabilir xorshift32. Sıfır üretilmediği için log() güvenlidir. */
static uint32_t random_word(void)
{
    seed ^= seed << 13;
    seed ^= seed >> 17;
    seed ^= seed << 5;
    return seed;
}

static double uniform(void)
{
    return random_word() / 4294967296.0;
}

static double limit(double v, double low, double high)
{
    return v < low ? low : v > high ? high : v;
}

static int unit_tests(void)
{
    const uint8_t payload[] = {0x96, 0x2b};
    const uint8_t expected[] = {
        0xaa, 0xaa, 0xaa, 0xaa, 0x2d, 0xd4, 2, 0x96, 0x2b, 0x85, 0xb8
    };
    uint8_t frame[MAX_FRAME];
    if (crc16((const uint8_t *)"123456789", 9) != 0x29b1)
        return 0;
    unsigned n = mtx_frame(frame, payload, sizeof payload);
    if (n != sizeof expected || memcmp(frame, expected, n) != 0)
        return 0;
    for (unsigned i = 0; i < 8 * n; ++i) {
        unsigned bit = !!(expected[i / 8] & (0x80u >> (i % 8)));
        if (mtx_chip(frame, i * 2) != !bit || mtx_chip(frame, i * 2 + 1) != bit)
            return 0;
    }
    /* Tek bir CRC biti bozuksa aynı veri geçerli sayılmamalı. */
    frame[n - 1] ^= 1;
    mrx_t rx;
    mrx_init(&rx);
    for (unsigned i = 0; i < n * 16; ++i)
        for (unsigned k = 0; k < SAMPLE_HZ / (2 * LIFI_BITRATE); ++k)
            mrx_push(&rx, mtx_chip(frame, i) ? 3000 : 1000);
    if (rx.ready != MRX_BAD_CRC)
        return 0;
    rx.ready = MRX_EMPTY;

    /* Aynı alıcıda bozuk CRC'den ve yarıda kesilmiş paketten sonra
     * yeniden kilitlenmeyi en kısa yasal boşlukla dene. Sabit baytlar
     * peş peşe çok sayıda kısa aralık üretir. */
    uint8_t full[MAX_PAYLOAD] = {0};
    if (mtx_frame(frame, full, 0) || mtx_frame(frame, full, MAX_PAYLOAD + 1))
        return 0;
    for (unsigned trial = 0; trial < 3; ++trial) {
        for (unsigned i = 0; i < GAP_MS * SAMPLE_HZ / 1000; ++i)
            mrx_push(&rx, 1000);
        memset(full, trial == 2 ? 0xff : 0, sizeof full);
        n = mtx_frame(frame, full, sizeof full);
        unsigned count = trial == 0 ? n / 2 : n;
        for (unsigned i = 0; i < count * 16; ++i)
            for (unsigned k = 0; k < CHIP_SAMPLES; ++k)
                mrx_push(&rx, mtx_chip(frame, i) ? 3000 : 1000);
        if (trial == 0 && rx.ready)
            return 0;
        if (trial && (rx.ready != MRX_OK || rx.len != MAX_PAYLOAD ||
                      memcmp(full, rx.payload, sizeof full)))
            return 0;
        rx.ready = MRX_EMPTY;
    }
    return 1;
}

/* Gerilimler volt cinsinden tepeden tepeye, saat farkı bağıl TX hızıdır. */
typedef struct {
    double signal, flicker, offset, phase, flicker_phase;
} channel_t;

static unsigned clipped;

static int transmit(const uint8_t *data, unsigned len, channel_t p, FILE *json)
{
    uint8_t frame[MAX_FRAME];
    unsigned chips = 16 * mtx_frame(frame, data, len);
    if (!chips)
        return 0;
    const double rf = 22000, gain = 1 + 47000.0 / 10000, mid = 1.65;
    const double dt = 1.0 / (SAMPLE_HZ * SUBSTEPS);
    const double tia_rc = rf * 47e-12, hp_rc = 4700 * 100e-9, adc_rc = 1000 * 1e-9;
    /* Bir kutuplu filtrelerde k = 1 - exp(-dt/RC). HPF için DC'yi çıkar. */
    const double kt = 1 - exp(-dt / tia_rc), kh = 1 - exp(-dt / hp_rc);
    const double ka = 1 - exp(-dt / adc_rc);
    /* Hedef genliği elde edecek uzaklık. Işınım şiddeti 100 mA'de 72 mW/sr,
       BPW34 yüzeyi 7,5 mm² ve duyarlılığı 0,6 A/W. */
    const double led_current = (5 - 1.35 - 0.2) / 47;
    const double intensity = 0.072 * led_current / 0.100;
    const double distance = sqrt(intensity * 7.5e-6 * 0.6 * rf * gain / p.signal);
    const double photo_on = intensity / (distance * distance) * 7.5e-6 * 0.6;
    /* Titreşimin ADC'deki genliği veriliyor. HPF zayıflamasını geriye doğru
       hesaplayıp 100 Hz akımını fotodiyotta ortamın 12 µA DC akımına ekle. */
    const double omega = tau * 100, x = omega * hp_rc;
    const double flicker_peak = p.flicker * 0.5 * sqrt(1 + x*x) / (x * rf * gain);
    const double ds = sin(omega * dt), dc = cos(omega * dt);
    double s = sin(p.flicker_phase), c = cos(p.flicker_phase);
    double tia = mid + rf * (12e-6 + flicker_peak * s), baseline = tia, adc = mid;
    const double period = 1 / (2 * LIFI_BITRATE * (1 + p.offset) * dt);
    double next = (IDLE + p.phase) * SUBSTEPS;
    unsigned samples = 2 * IDLE + (unsigned)ceil(p.phase + chips * period / SUBSTEPS);
    unsigned chip = 0, events = 0, good = 0;
    double led = 0;
    mrx_t rx;
    mrx_init(&rx);
    if (json) {
        /* İki sabit örnek metni de tırnak veya kaçış karakteri içermeyen ASCII. */
        fprintf(json, "{\n  \"sampleRateHz\": %u, \"bitrate\": %u, \"expectedText\": \"%.*s\",\n"
                "  \"parameters\": {\"amplitudeMvPP\": %.0f, \"flickerMvPP\": %.0f, "
                "\"flickerHz\": 100, \"noiseMvRms\": %.1f, \"clockOffsetPct\": %.2f, "
                "\"phaseSamples\": %.4f, \"flickerPhaseRad\": %.3f, \"idleSamples\": %u, "
                "\"adcBits\": 12, \"vrefMv\": 3300},\n  \"samples\": [",
                (unsigned)SAMPLE_HZ, (unsigned)LIFI_BITRATE, (int)len, (const char *)data,
                1000*p.signal, 1000*p.flicker, 1000*noise_rms, 100*p.offset,
                p.phase, p.flicker_phase, (unsigned)IDLE);
    }
    for (unsigned i = 0; i < samples; ++i) {
        /* ADC aralığını bölmek, 1 µs civarındaki iki geçişi ve kenarların
           örnekler arasına düşmesini modellemeye yarar. */
        for (unsigned j = 0; j < SUBSTEPS; ++j) {
            if (i * SUBSTEPS + j >= next) {
                led = chip < chips ? photo_on * mtx_chip(frame, chip++) : 0;
                next += period;
            }
            double photocurrent = led + 12e-6 + flicker_peak * s;
            tia += kt * (limit(mid + rf * photocurrent, 0.02, 3.28) - tia);
            baseline += kh * (tia - baseline);
            double output = mid + gain * (tia - baseline);
            double saturated = limit(output, 0.02, 3.28);
            clipped += saturated != output;
            adc += ka * (saturated - adc);
            /* Sinüs ve kosinüsü her alt adımda 2π·100·dt kadar döndür. */
            double old_s = s;
            s = old_s * dc + c * ds;
            c = c * dc - old_s * ds;
        }
        /* ADC girişine bağımsız Gauss gürültüsü ekle, 12 bite yuvarla. */
        double u = uniform();
        double noise = noise_rms * sqrt(-2 * log(u)) * cos(tau * uniform());
        uint16_t sample = (uint16_t)(limit(adc + noise, 0, 3.3) * (4095 / 3.3) + 0.5);
        if (json)
            fprintf(json, "%s%s%u", i ? "," : "", (i % 24) ? "" : "\n    ", (unsigned)sample);
        mrx_push(&rx, sample);
        if (rx.ready) {
            ++events;
            good = rx.ready == MRX_OK && rx.len == len && memcmp(rx.payload, data, len) == 0;
            rx.ready = MRX_EMPTY;
        }
    }
    if (json)
        fputs("\n  ]\n}\n", json);
    return events == 1 && good;
}

#if LIFI_BITRATE == 10000
static int vector(const char *path, const char *text, channel_t p)
{
    FILE *file = fopen(path, "w");
    if (!file) {
        perror(path);
        return 0;
    }
    int ok = transmit((const uint8_t *)text, (unsigned)strlen(text), p, file);
    int failed = ferror(file);
    return fclose(file) == 0 && !failed && ok;
}
#endif

int main(void)
{
    if (!unit_tests()) {
        fputs("CRC veya Manchester birim testi başarısız.\n", stderr);
        return 1;
    }
    printf("CRC 0x29B1, bayt ve bit sırası, bozuk CRC reddi tamam. %u bit/s\n",
           (unsigned)LIFI_BITRATE);
    const unsigned mv[] = {30, 50, 80, 110, 310, 1250, 2000, 3000};
    unsigned required = 0, errors = 0, total = 0;
    printf("mV p-p   Titreşim 0–300 mV (FER)    300–500 mV (FER)\n");
    for (unsigned a = 0; a < sizeof mv / sizeof mv[0]; ++a) {
        unsigned bad = 0, stress_bad = 0;
        for (unsigned trial = 0; trial < NORMAL + STRESS; ++trial) {
            uint8_t data[MAX_PAYLOAD];
            unsigned len = 1 + random_word() % MAX_PAYLOAD;
            for (unsigned k = 0; k < len; ++k)
                data[k] = (uint8_t)random_word();
            channel_t p;
            p.signal = mv[a] / 1000.0;
            p.flicker = trial < NORMAL ? 0.3 * uniform() : 0.3 + 0.2 * uniform();
            if (trial % 4 == 0)
                p.flicker = trial < NORMAL ? 0.3 : 0.5;
            if (trial == 1)
                p.flicker = 0;
            p.offset = trial % 3 ? (trial % 2 ? 0.02 : -0.02) : 0.04 * uniform() - 0.02;
            p.phase = uniform();
            p.flicker_phase = tau * uniform();
            if (!transmit(data, len, p, NULL)) {
                if (trial < NORMAL)
                    ++bad;
                else
                    ++stress_bad;
            }
            ++total;
        }
        printf("%5u      %3u/%d (%6.2f%%)       %2u/%d (%6.2f%%)\n",
               mv[a], bad, NORMAL, 100.0 * bad / NORMAL,
               stress_bad, STRESS, 100.0 * stress_bad / STRESS);
        if (mv[a] >= 80) {
            required += NORMAL;
            errors += bad;
        }
    }
    printf("%u rastgele çerçeve, hedef aralıkta %u/%u hata, %u kırpılan alt adım.\n",
           total, errors, required, clipped);
    if (errors || !clipped)
        return 1;
#if LIFI_BITRATE == 10000
    if (!vector("../web/public/testvectors/rx_vector_1.json", "STM32 Li-Fi test 0123456789",
                (channel_t){1.25, 0.05, 0.004, 0.375, 1.2}) ||
        !vector("../web/public/testvectors/rx_vector_2.json", "Zayif sinyal 0123456789",
                (channel_t){0.08, 0.30, -0.02, 0.8125, 2.5})) {
        fputs("JSON vektörleri yazılamadı veya çözülemedi.\n", stderr);
        return 1;
    }
    puts("İki JSON vektörü yazıldı ve C ile çözüldü.");
#endif
    return 0;
}

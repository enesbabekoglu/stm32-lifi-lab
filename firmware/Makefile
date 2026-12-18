# Yerel Arm kurulumu yoksa PATH üzerindeki CubeIDE/GNU araçlarını kullan.
PREFIX ?= $(if $(wildcard .toolchain/bin/arm-none-eabi-gcc),.toolchain/bin/,)arm-none-eabi-
HOST_CC ?= cc
LIFI_BITRATE ?= 10000
WARN = -Wall -Wextra -Werror
FLAGS = -mcpu=cortex-m0plus -mthumb -Os -g -std=c11 $(WARN) -ffreestanding \
        -ffunction-sections -fdata-sections -DSTM32L011xx -DLIFI_BITRATE=$(LIFI_BITRATE) \
        -Icommon -Icmsis/device -Icmsis/core
SCRIPT = ld/stm32l011k4.ld
LINK = -nostdlib -T$(SCRIPT) -Wl,--gc-sections
SHARED = common/clock.c common/uart.c common/crc16.c cmsis/device/startup_stm32l011xx.s
HEADERS = $(wildcard common/*.h cmsis/core/*.h cmsis/device/*.h)
TEST_SRC = tests/channel.c common/manchester_tx.c common/manchester_rx.c common/crc16.c
IMAGES = build/tx.elf build/rx.elf

.PHONY: all size clean test
all: bin/tx.bin bin/rx.bin build/tx.hex build/rx.hex size

build bin:
	mkdir -p $@

# Hız değişince her iki kartın dosyalarını da yenile.
build/rate-$(LIFI_BITRATE): | build
	rm -f build/rate-*
	touch $@

build/%.elf: %/main.c common/manchester_%.c $(SHARED) $(HEADERS) $(SCRIPT) build/rate-$(LIFI_BITRATE) Makefile
	$(PREFIX)gcc $(FLAGS) $(LINK) -Wl,-Map,build/$*.map $(filter %.c %.s,$^) -lgcc -o $@

build/%.hex: build/%.elf
	$(PREFIX)objcopy -O ihex $< $@

build/%.bin: build/%.elf
	$(PREFIX)objcopy -O binary $< $@

.SECONDARY: build/tx.bin build/rx.bin
bin/%.bin: build/%.bin | bin
	cp $< $@

size: $(IMAGES)
	$(PREFIX)size $^

build/channel-%: $(TEST_SRC) $(wildcard common/*.h) Makefile | build
	$(HOST_CC) -std=c11 -O2 $(WARN) -Icommon -DLIFI_BITRATE=$* $(TEST_SRC) -lm -o $@

test: build/channel-10000 build/channel-20000
	mkdir -p ../web/public/testvectors
	./build/channel-10000
	./build/channel-20000

clean:
	rm -rf build

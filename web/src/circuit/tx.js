import { nucleo, part, resistor, ceramic, electrolytic, wire } from './components.js'
export const tx = [
  nucleo(false),
  wire(1, 'red', '4j B+@4.5', '+5V', 1, 6),
  wire(2, 'black', '2j B-GND@1.5', 'GND', -1, 5),
  wire(3, 'black', '4b F-GND@4.5', 'GND', -1, 7),
  electrolytic('C1', 100, 'B+@25.5 B-GND@25.5', '+5V GND'),
  ceramic('C2', '104', 'B+@27.5 B-GND@27.5', '+5V GND'),
  part('Q1', 'to92', '2N2222A', '28b 29b 30b', 'E B C', 'GND BASE LED_K', {
    face: [0, 0, 1],
    tip: 'Düz yüz öne baksın. Bacakları 2,54 mm arala. Emetör, taban ve kolektör sırasını ölçerek doğrula.',
  }),
  resistor('R_B', 470, '25d 29d', 'DATA BASE', 'flat'),
  resistor('R_BE', 10000, '29a F-GND@29.5', 'BASE GND'),
  wire(5, 'black', '28a F-GND@27.5', 'GND', -1, 5),
  resistor('R_LED', 47, '30i B+@29.5', 'LED_A +5V'),
  part('D1', 'irLed', 'TSAL6200', '30f 30e', 'Anot Katot', 'LED_A LED_K', {
    aim: [1, 0, 0],
    tip: 'Uzun bacak (anot) 30f deliğine, kısa bacak (katot) 30e deliğine. Bacakları 90° bük, kubbe sağa baksın.',
  }),
  wire(4, 'yellow', '15a 25a', 'DATA', 1, 7),
]
export const txStrips = {
  '+5V': '4h B+',
  GND: '4d 2h F-GND B-GND 28b',
  LED_A: '30f',
  LED_K: '30e',
  BASE: '29b',
  DATA: '15d 25a',
}

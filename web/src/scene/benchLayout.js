// Masa düzeni (1 birim = 1 mm, y yukarı). Uygulama ve film aynı yerleşimi kullanır.
// Masa üstü y = -10.55, mavi ESD matın üstü y ≈ -8.5 (mat: x −375…375, z −81…219). Kamera +z tarafında (ön).
// Değerler 15 cm mesafe içindir; tahtalar mesafeyle x ekseninde kayar, bu yüzden tahtaya bağlı her şey
// tahta merkezine göre (board) verilir. Verici tahtası merkezi ≈ x −121, alıcı ≈ x +111 (15 cm).
export const DESK_Y = -10.55
export const MAT_Y = -8.5

export const benchLayout = {
  // Her kart kendi dizüstüsüne bağlı. Dizüstüler matın arkasında, masanın üstünde, hafifçe ortaya dönük.
  laptops: {
    tx: { position: [-345, DESK_Y, -205], yawDeg: 12, lidDeg: 108, port: 'usbAR' }, // sağ USB-A: kart tarafına bakar
    rx: { position: [345, DESK_Y, -205], yawDeg: -12, lidDeg: 108, port: 'usbA1' }, // sol USB-A
  },
  // Osiloskop iki dizüstünün arasında, arkada, ekranı kameraya dönük.
  scope: { position: [0, DESK_Y, -250], yawDeg: 0 },
  // Multimetre matın sol önünde düz yatar, ekranı arkaya (−z) bakar.
  meter: { position: [-255, MAT_Y, 118], yawDeg: 8 },
  // Osiloskop ölçümü için alıcıya takılan kısa test jumperları (boş delikler).
  testPins: { ch1: { side: 'rx', hole: '6g' }, ch2: { side: 'rx', hole: '7a' }, ground: { side: 'rx', hole: 'F-GND@13.5' } },
  // Multimetrenin orta nokta ölçümü: kırmızı 11c, siyah ön toprak rayı.
  meterVmid: { red: { side: 'rx', hole: '11c' }, black: { side: 'rx', hole: 'F-GND@13.5' } },
  // Film "kit" durumu: parçalar tahtaların önünde, matın üstünde düzenli sıralar halinde.
  tray: {
    tx: { board: 'tx', offset: [0, 0, 92], rowGap: 16, colGap: 15 },   // verici parçaları verici tahtasının önünde
    rx: { board: 'rx', offset: [0, 0, 92], rowGap: 16, colGap: 13 },   // alıcı parçaları alıcı tahtasının önünde
    wires: { position: [0, MAT_Y, 150] },                               // jumper demeti ortada önde
    nucleo: { tx: { board: 'tx', offset: [0, 0, 58] }, rx: { board: 'rx', offset: [0, 0, 58] } },
  },
}

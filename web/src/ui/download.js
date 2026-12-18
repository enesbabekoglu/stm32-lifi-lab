import { $, all } from './icons.js'

export function downloads(files, bins) {
  const file = $('#file'),
    status = $('#downloadStatus')
  async function save(filename, getData) {
    status.textContent = ''
    try {
      const data = await getData()
      const link = document.createElement('a')
      link.download = filename
      link.href = URL.createObjectURL(new Blob([data]))
      link.click()
      setTimeout(() => URL.revokeObjectURL(link.href), 30000)
      status.textContent = filename + ' indirme isteği gönderildi.'
    } catch {
      status.textContent = 'İndirme tamamlanamadı. Kaynak dosyası için Kopyala seçeneğini kullanabilirsin.'
    }
  }
  $('#save').onclick = () => save(file.value.split('/').pop(), () => files[file.value])
  $('#copy').onclick = async () => {
    try {
      await navigator.clipboard.writeText(files[file.value])
      status.textContent = 'Kaynak kod panoya kopyalandı.'
    } catch {
      const range = document.createRange()
      range.selectNodeContents($('dialog code'))
      const selection = getSelection()
      selection.removeAllRanges()
      selection.addRange(range)
      status.textContent = 'Kod seçildi. Kopyalamak için Ctrl+C veya ⌘C kullan.'
    }
  }
  all('.sources button').forEach((button, i) => {
    const [path, url] = Object.entries(bins)[i]
    button.onclick = () =>
      save(path.split('/').pop(), async () => {
        const raw = atob(url.slice(url.indexOf(',') + 1))
        const bytes = new Uint8Array(raw.length)
        for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i)
        return bytes.buffer
      })
  })
}

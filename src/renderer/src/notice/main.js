import '../theme/tokens.css'

// The short message after picking a color. Plain DOM, so it is listening as soon as the page has loaded.
const root = document.getElementById('root')
root.className = 'flex items-center gap-3 border border-[#26364d] bg-elevated px-3 text-[13px]'
root.setAttribute('role', 'status')

window.phcaptureNotice.onShow(({ hex, error }) => {
  const text = document.createElement('span')
  if (error) {
    text.textContent = error
    root.replaceChildren(text)
    return
  }
  const swatch = document.createElement('span')
  swatch.className = 'h-6 w-6 shrink-0 rounded-md border border-white/40'
  swatch.style.backgroundColor = hex
  const code = document.createElement('strong')
  code.className = 'font-mono'
  code.textContent = hex
  text.append(code, ' copied')
  root.replaceChildren(swatch, text)
})

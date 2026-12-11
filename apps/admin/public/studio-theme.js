// Apply saved theme settings before Studio's first paint.
const studioRoot = document.documentElement
let studioTheme = 'system'
let studioPreset = 'default'
try {
  studioTheme = localStorage.getItem('theme') || studioTheme
  studioPreset = localStorage.getItem('studio-preset') || studioPreset
} catch {
  // System defaults still apply when browser storage is unavailable.
}
studioRoot.dataset.theme = studioTheme
studioRoot.dataset.themePreset = studioPreset
studioRoot.classList.toggle(
  'dark',
  studioTheme === 'dark' ||
    (studioTheme === 'system' && matchMedia('(prefers-color-scheme: dark)').matches),
)

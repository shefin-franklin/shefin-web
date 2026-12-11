// Apply the saved mode or the device default before Studio's first paint.
const studioRoot = document.documentElement
let studioTheme = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
try {
  const savedTheme = localStorage.getItem('theme')
  if (savedTheme === 'light' || savedTheme === 'dark') studioTheme = savedTheme
} catch {
  // The device default still applies when browser storage is unavailable.
}
studioRoot.dataset.theme = studioTheme
studioRoot.classList.toggle('dark', studioTheme === 'dark')

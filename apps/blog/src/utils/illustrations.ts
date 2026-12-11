/** Enhance sanitized article markup and return a cleanup for every DOM change. */
export function enrichIllustrations(element: HTMLElement, zoom: (image: HTMLImageElement) => void) {
  const cleanups: (() => void)[] = []
  for (const img of element.querySelectorAll('img')) {
    img.loading = 'lazy'
    const trigger = document.createElement('button')
    trigger.type = 'button'
    trigger.className = 'zoom'
    trigger.setAttribute('aria-label', 'Enlarge ' + (img.alt || 'image'))
    img.before(trigger)
    trigger.append(img)
    trigger.onclick = () => zoom(img)
    const caption = document.createElement('span')
    caption.className = 'caption'
    if (img.title) {
      caption.textContent = img.title
      trigger.after(caption)
    }
    cleanups.push(() => {
      trigger.before(img)
      trigger.remove()
      caption.remove()
    })
  }
  for (const link of element.querySelectorAll('p > a:only-child')) {
    const url = new URL((link as HTMLAnchorElement).href)
    if (url.hostname !== 'www.youtube.com' || url.pathname !== '/watch') continue
    const id = url.searchParams.get('v')
    if (!id || !/^[-_a-zA-Z0-9]{11}$/.test(id)) continue
    const button = document.createElement('button')
    button.textContent = 'Load video'
    link.after(button)
    let frame: HTMLIFrameElement | undefined
    button.onclick = () => {
      frame = document.createElement('iframe')
      frame.src = 'https://www.youtube-nocookie.com/embed/' + id
      frame.title = link.textContent || 'Embedded video'
      frame.allowFullscreen = true
      frame.referrerPolicy = 'no-referrer'
      frame.className = 'video'
      button.replaceWith(frame)
    }
    cleanups.push(() => {
      frame?.remove()
      button.remove()
    })
  }
  return () => cleanups.forEach((f) => f())
}

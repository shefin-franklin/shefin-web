/** Full-screen startup and compact in-page states share Studio's theme tokens. */
export function StudioLoading({
  label = 'Loading workspace…',
  screen = false,
}: {
  label?: string
  screen?: boolean
}) {
  return (
    <div
      className={screen ? 'studio-loading studio-loading-screen' : 'studio-loading'}
      role="status"
    >
      <span className="studio-loading-spinner" aria-hidden="true" />
      <span className="sr-only">{label}</span>
    </div>
  )
}

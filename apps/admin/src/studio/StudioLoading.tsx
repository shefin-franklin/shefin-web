/** Full-screen startup and compact in-page states share Studio's theme tokens. */
export function StudioLoading({
  label = 'Loading workspace…',
  screen = false,
}: {
  label?: string
  screen?: boolean
}) {
  return (
    <div className={screen ? 'studio-loading studio-loading-screen' : 'studio-loading'}>
      <div className="studio-loading-status" role="status">
        {screen && (
          <span className="studio-loading-brand">
            <img src="/mark.svg" width="32" height="32" alt="" />
            Shefin Studio
          </span>
        )}
        <span className="studio-loading-message">
          <span className="studio-loading-spinner" aria-hidden="true" />
          {label}
        </span>
      </div>
    </div>
  )
}

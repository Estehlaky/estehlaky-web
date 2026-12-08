/** Shown instead of the app when the environment configuration is invalid. Developer-facing, so English only. */
export function ConfigError({ errors }: { errors: string[] }) {
  return (
    <main className="not-found" dir="ltr" lang="en">
      <h1>Configuration problem</h1>
      <p className="muted">The app cannot start because its environment settings are invalid.</p>
      <ul className="alert alert-danger" style={{ flexDirection: 'column', textAlign: 'start', maxWidth: 640 }}>
        {errors.map((message) => (
          <li key={message} style={{ listStylePosition: 'inside' }}>
            {message}
          </li>
        ))}
      </ul>
      <p className="muted">
        Fix the matching <code>.env.&lt;mode&gt;</code> file (or the variables set in your hosting pipeline) and rebuild.
      </p>
    </main>
  );
}

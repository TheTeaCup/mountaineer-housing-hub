export default function ErrorScreen({ statusCode }: { statusCode?: number }) {
  return (
    <main className="error-screen">
      <section className="error-screen-card" aria-labelledby="error-title">
        <a className="error-screen-brand" href="/">
          Mountaineer Housing Hub
        </a>
        <div className="error-screen-icon" aria-hidden="true">
          !
        </div>
        <p className="error-screen-eyebrow">
          {statusCode ? `Error ${statusCode}` : "Something went wrong"}
        </p>
        <h1 id="error-title">Let’s get you back to finding home.</h1>
        <p>
          We couldn’t load this page. Try reloading it, or head back to search
          to keep exploring places in Boone.
        </p>
        <div className="error-screen-actions">
          <button type="button" onClick={() => window.location.reload()}>
            Reload page
          </button>
          <a href="/search">Back to search</a>
        </div>
        <p className="error-screen-hint">
          If this keeps happening, please try again later.
        </p>
      </section>
    </main>
  );
}

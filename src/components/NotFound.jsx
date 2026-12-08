/** 404 page body, shown inside the site Layout. */
export default function NotFound() {
  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4 px-6">
      <h1 className="font-header text-6xl">404</h1>
      <p className="font-body text-muted text-lg">Page not found</p>
      <a href="/" className="font-header text-sm uppercase tracking-wider hover:opacity-70 transition-opacity">
        Back to home
      </a>
    </div>
  );
}

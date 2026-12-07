// Shown only in Draft Mode (docs/SITE_PREVIEW_PLAN.md §3), so an editor
// never mistakes a draft for the live site.
export function PreviewBar() {
  return (
    <div
      role="status"
      className="fixed inset-x-0 bottom-0 z-50 flex items-center justify-center gap-4 bg-amber-300 px-4 py-2 text-sm font-medium text-amber-950"
    >
      <span>Previewing a draft. Visitors still see the published page.</span>
      <form action="/api/draft/exit" method="post">
        <button
          type="submit"
          className="rounded border border-amber-950/40 px-3 py-1 hover:bg-amber-200"
        >
          Exit preview
        </button>
      </form>
    </div>
  );
}

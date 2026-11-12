// client/src/components/Pagination.jsx (replace)
export default function Pagination({ pagination, onPage }) {
  const { page, pages, total } = pagination;
  if (pages <= 1) return null;

  return (
    <div className="pager">
      <button className="btn btn-ghost btn-sm" disabled={page <= 1} onClick={() => onPage(page - 1)}>← Prev</button>
      <span className="muted small">Page {page} of {pages} · {total} total</span>
      <button className="btn btn-ghost btn-sm" disabled={page >= pages} onClick={() => onPage(page + 1)}>Next →</button>
    </div>
  );
}
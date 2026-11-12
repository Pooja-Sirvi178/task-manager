// client/src/components/Pagination.jsx
export default function Pagination({ pagination, onPage }) {
  const { page, pages, total } = pagination;
  if (pages <= 1) return <p className="muted">{total} total</p>;

  return (
    <div className="pager">
      <button disabled={page <= 1} onClick={() => onPage(page - 1)}>Prev</button>
      <span>Page {page} of {pages} ({total} total)</span>
      <button disabled={page >= pages} onClick={() => onPage(page + 1)}>Next</button>
    </div>
  );
}
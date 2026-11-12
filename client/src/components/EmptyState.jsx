// client/src/components/EmptyState.jsx
export default function EmptyState({ icon = '📭', title, text, action }) {
  return (
    <div className="empty card">
      <div className="icon">{icon}</div>
      <h3>{title}</h3>
      {text && <p>{text}</p>}
      {action}
    </div>
  );
}
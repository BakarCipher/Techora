export default function Loading() {
  return (
    <div className="wrap section" role="status" aria-label="Loading">
      <div className="skeleton" style={{ height: 300 }} />
      <div className="product-grid">
        {[1, 2, 3, 4].map((i) => (
          <div className="skeleton" key={i} style={{ height: 320 }} />
        ))}
      </div>
    </div>
  );
}

import Link from "next/link";
export default function NotFound() {
  return (
    <div className="wrap section empty">
      <p className="eyebrow blue">404</p>
      <h1>A little off the beaten path.</h1>
      <p>That page or product is no longer available.</p>
      <Link className="button primary" href="/products">
        Discover something new ↗
      </Link>
    </div>
  );
}

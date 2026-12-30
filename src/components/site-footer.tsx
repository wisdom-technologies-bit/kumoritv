import Link from "next/link";

export default function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="site-footer-inner">
        <div className="site-footer-brand">
          <Link href="/" className="brand">Kumori<i>TV</i></Link>
          <p>Find your kind of wonder.</p>
        </div>
        <nav className="site-footer-links" aria-label="Footer navigation">
          <Link href="/browse">Discover anime</Link>
          <Link href="/trending">Trending</Link>
          <Link href="/popular">Popular</Link>
          <Link href="/seasonal">This season</Link>
          <Link href="/upcoming">Coming next</Link>
          <Link href="/top">Top rated</Link>
          <Link href="/updated">Recently updated</Link>
          <Link href="/released">Recently released</Link>
          <Link href="/genres">Browse by genre</Link>
          <Link href="/formats">Browse by format</Link>
          <Link href="/login">Your account</Link>
        </nav>
        <div className="site-footer-bottom">
          <span>© {new Date().getFullYear()} KumoriTV</span>
          <span>Discover responsibly · Support official releases</span>
        </div>
      </div>
    </footer>
  );
}

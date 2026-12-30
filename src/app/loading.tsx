import SiteHeader from "@/components/site-header";

function PosterSkeleton({ count = 6 }: { count?: number }) {
  return <div className="loading-rail" aria-hidden="true">{Array.from({ length: count }, (_, index) => <div className="loading-card" key={index}><div className="loading-poster skeleton"/><div className="loading-line skeleton"/><div className="loading-line short skeleton"/></div>)}</div>;
}

export default function Loading() {
  return <main className="shell" aria-busy="true" aria-label="Loading KumoriTV">
    <SiteHeader active="discover"/>
    <div className="loading-hero skeleton"><div className="loading-hero-copy"><div className="loading-line short skeleton"/><div className="loading-heading skeleton"/><div className="loading-line skeleton"/><div className="loading-line medium skeleton"/></div></div>
    {[0,1,2].map((section)=><section className="section" key={section}><div className="loading-section-title skeleton"/><PosterSkeleton/></section>)}
    <span className="sr-only">Loading anime catalogue…</span>
  </main>;
}

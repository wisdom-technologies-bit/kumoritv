import SiteHeader from "@/components/site-header";

export default function AnimeLoading() {
  return <main className="shell" aria-busy="true" aria-label="Loading anime details">
    <SiteHeader active="discover"/>
    <section className="glass detail-panel loading-detail">
      <div className="loading-banner skeleton"/>
      <div className="loading-detail-content">
        <div className="loading-detail-poster skeleton"/>
        <div className="loading-detail-copy"><div className="loading-line short skeleton"/><div className="loading-detail-title skeleton"/><div className="loading-line skeleton"/><div className="loading-line medium skeleton"/><div className="loading-line skeleton"/><div className="loading-filters"><span className="loading-filter skeleton"/><span className="loading-filter skeleton"/><span className="loading-filter skeleton"/></div></div>
      </div>
    </section>
    <section className="section"><div className="loading-section-title skeleton"/><div className="loading-grid">{Array.from({length:8},(_,i)=><div className="loading-card" key={i}><div className="loading-poster skeleton"/><div className="loading-line skeleton"/></div>)}</div></section>
    <span className="sr-only">Loading anime details…</span>
  </main>;
}

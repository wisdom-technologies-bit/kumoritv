import SiteHeader from "@/components/site-header";

export default function BrowseLoading() {
  return <main className="shell" aria-busy="true" aria-label="Loading anime catalogue">
    <SiteHeader active="explore"/>
    <section className="section">
      <div className="loading-line short skeleton"/>
      <div className="loading-heading browse-loading-heading skeleton"/>
      <div className="loading-line medium skeleton"/>
      <div className="loading-filters">{[0,1,2].map(i=><span className="loading-filter skeleton" key={i}/>)}</div>
      <div className="loading-grid">{Array.from({length:18},(_,i)=><div className="loading-card" key={i}><div className="loading-poster skeleton"/><div className="loading-line skeleton"/><div className="loading-line short skeleton"/></div>)}</div>
    </section>
    <span className="sr-only">Loading anime results…</span>
  </main>;
}

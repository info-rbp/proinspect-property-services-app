import { Link } from 'react-router';
import type { ReactNode } from 'react';
import { BrandImage, type BrandImageKey } from './brand-image';

type Waypoint = { label: string; to: string; note: string };

export function EditorialHero({
  eyebrow,
  title,
  intro,
  image,
  primary,
  secondary,
  home = false,
  breadcrumbs,
  benefit,
  qualification,
  band,
  waypoints,
  caption,
}: {
  eyebrow: string;
  title: string;
  intro?: string;
  image: BrandImageKey;
  primary?: { label: string; to: string };
  secondary?: { label: string; to: string };
  home?: boolean;
  breadcrumbs?: readonly { label: string; to?: string }[];
  benefit?: string;
  qualification?: ReactNode;
  band?: string;
  waypoints?: readonly Waypoint[];
  caption?: string;
}) {
  const landing = Boolean(waypoints?.length);
  const focusSection = (to: string) => {
    if (landing && to.startsWith('#')) {
      document.getElementById(to.slice(1))?.focus({ preventScroll: true });
    }
  };
  return (
    <>
    <header data-public-band={band} className={'pi-editorial-hero' + (home ? ' pi-editorial-hero-home' : '') + (landing ? ' pi-landing-hero' : '') + (band === 'service-hero' ? ' pi-service-detail-hero' : '')}>
      <div className="site-container">
        {!home && (
          <nav className="pi-breadcrumbs" aria-label="Breadcrumb">
            <Link to="/">Home</Link>
            {(breadcrumbs ?? [{ label: eyebrow }]).map((crumb, i) => (
              <span className="pi-breadcrumb-part" key={i}>
                <span aria-hidden="true">/</span>
                {crumb.to ? <Link to={crumb.to}>{crumb.label}</Link> : <span aria-current="page">{crumb.label}</span>}
              </span>
            ))}
          </nav>
        )}
        <div className="pi-editorial-hero-grid">
          <div className="pi-editorial-copy">
            <p className="eyebrow">{eyebrow}</p>
            <h1>{title.includes('\n') ? title.split('\n').map((line, i) => <span key={line}>{i > 0 && <br />}{line}</span>) : title}</h1>
            {benefit && <p className="pi-service-benefit">{benefit}</p>}
            {intro && <p className="pi-editorial-intro">{intro}</p>}
            {(primary || secondary) && (
              <div className="actions">
                {primary && (
                  <Link className="button" to={primary.to} reloadDocument={landing && primary.to.startsWith('#')} onClick={() => focusSection(primary.to)}>
                    {primary.label}
                    <span aria-hidden="true">→</span>
                  </Link>
                )}
                {secondary && (
                  <Link className="pi-inline-link" to={secondary.to} reloadDocument={(home || landing) && secondary.to.startsWith('#')} onClick={() => focusSection(secondary.to)}>
                    {secondary.label}
                    <span aria-hidden="true">{secondary.to.startsWith('#') ? '↓' : /^https?:\/\//.test(secondary.to) ? '↗' : '→'}</span>
                  </Link>
                )}
              </div>
            )}
            {qualification && <p className="pi-service-qualification">{qualification}</p>}
          </div>
          {home ? (
            <figure className="pi-editorial-hero-image pi-home-photo-frame">
              <div className="pi-home-photo-core">
                <BrandImage name={image} priority showFallback objectPosition="center 52%" sizes="(max-width: 900px) 92vw, (max-width: 1340px) 50vw, 680px" />
              </div>
              <figcaption className="pi-home-photo-caption">
                <span>Property services</span><span>Western Australia</span>
              </figcaption>
            </figure>
          ) : landing ? (
            <figure className="pi-editorial-hero-image pi-landing-photo">
              <div><BrandImage name={image} priority showFallback sizes="(max-width: 800px) 92vw, (max-width: 1340px) 50vw, 680px" /></div>
              <figcaption><span>{caption ?? eyebrow}</span><span>Western Australia</span></figcaption>
            </figure>
          ) : <div className="pi-editorial-hero-image"><BrandImage name={image} priority /></div>}
        </div>
      </div>
    </header>
    {landing && <nav className="pi-landing-index" aria-label="Quick links">
      <div className="site-container pi-landing-index-grid">
        {waypoints?.map(({label,to,note},i) => <Link key={to} to={to} reloadDocument={to.startsWith('#')} onClick={() => focusSection(to)}>
          <span className="pi-landing-index-number" aria-hidden="true">{String(i+1).padStart(2,'0')}</span>
          <span><strong>{label}</strong><span>{note}</span></span>
          <span className="pi-landing-index-arrow" aria-hidden="true">{to.startsWith('#')?'↓':'→'}</span>
        </Link>)}
      </div>
    </nav>}
    </>
  );
}

export function EditorialSteps(){
 const steps: Array<{title:string;copy:string;image:'residential'|'leasing'|'maintenance'}>=[
  {title:'Tell us what you need',copy:'Choose an inspection, maintenance visit or other property task, or tell us the outcome you have in mind.',image:'residential'},
  {title:'Agree the details',copy:'Confirm the authorised contact, service scope, lawful access, price and an available appointment where offered.',image:'maintenance'},
  {title:'Keep a useful record',copy:'Follow the instructed work and review issued documents in your authorised property workspace.',image:'leasing'},
 ];
 return <section className="mkt-section pi-editorial-section pi-neutral"><div className="site-container">
  <div className="pi-section-heading"><p className="eyebrow">A straightforward process</p><h2>Design With You In Mind.</h2></div>
  <ol className="pi-process-list pi-process-illustrated">{steps.map((item,i)=><li key={item.title}>
   <BrandImage name={item.image}/><span className="pi-step-number">0{i+1}</span><h3>{item.title}</h3><p>{item.copy}</p></li>)}</ol>
 </div></section>;
}

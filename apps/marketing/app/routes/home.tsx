import { Link } from 'react-router';
import { useEffect } from 'react';
import { BrandImage, type BrandImageKey } from '../components/brand-image';
import { EditorialHero } from '../components/editorial';
import { seo } from '../lib/seo';
import { HomeSubscriptionTiles } from '../components/home-subscription-tiles';

export const meta = () => seo(
  'Property Services in Western Australia | ProInspect',
  'Explore inspections, leasing and maintenance support, learn about Co-Living and RoomShare, or compare ProInspect’s monthly property service plans.',
  '/'
);

type HomeBanner={id:string;title:string;copy:string;image:BrandImageKey;alt:string;objectPosition?:string;href:string;action:string;label:string};
const serviceBanners:HomeBanner[]=[
 {id:'home-residential',label:'Residential',title:'Day-to-day support for rentals',copy:'Get help with property inspections, leasing and tenancy administration, whether you manage your own rental or work for an agency.',image:'residential-interior',alt:'Bright open-plan Western Australian rental living and dining room with timber flooring and natural daylight',href:'/residential',action:'Explore Residential'},
 {id:'home-co-living',label:'Co-Living',title:'Set up and care for a shared home',copy:'Find out how we help owners prepare suitable properties for Co-Living and support residents and shared households.',image:'co-living',alt:'Welcoming shared kitchen, dining and living room configured for co-living residents',href:'/co-living',action:'Explore Co-Living'},
 {id:'home-commercial',label:'Commercial',title:'Planned support for commercial properties',copy:'Read about proposed services for offices, shops and other commercial premises, including inspections, tenant liaison and maintenance coordination.',image:'commercial',alt:'Contemporary commercial building with a landscaped entrance',href:'/commercial',action:'Explore Commercial'},
 {id:'home-maintenance',label:'Maintenance',title:'Repairs and property upkeep',copy:'Find out how we can help with repairs and improvements, including coordinating approved contractors.',image:'maintenance',alt:'Well maintained timber window and entrance set into a limestone wall',href:'/maintenance',action:'Explore Maintenance'},
 {id:'home-leasing',label:'Leasing',title:'Find a place to rent',copy:'Browse advertised rentals and shared accommodation. Check inspection times and how to apply on each listing, where available.',image:'leasing',alt:'Light-filled apartment living room opening onto a landscaped courtyard',href:'/leasing',action:"See What's Available"},
];
const startingPoints = [
  { title: 'I manage a rental', description: 'Inspections, leasing and day-to-day support', href: '/residential', icon: 'M3 11l9-7 9 7M5 10v10h14V10M10 20v-6h4v6' },
  { title: 'I’m looking to rent', description: 'Listings, inspections and how to apply', href: '/leasing', icon: 'M11 17a6 6 0 1 0 0-12 6 6 0 0 0 0 12Zm4.25-1.75L20 20' },
  { title: 'I want ongoing support', description: 'Monthly plans and what they include', href: '#home-subscriptions', icon: 'M6 3h9l4 4v14H6zM14 3v5h5M9 12h7m-7 4h7' },
];
function HomeStartingPoints() {
  return <nav className="pi-home-start" aria-label="Common starting points">
    <div className="site-container pi-home-start-grid">
      {startingPoints.map(({title,description,href,icon}) => <Link key={href} to={href} reloadDocument={href.startsWith('#')} className="pi-home-start-link">
        <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={icon}/></svg>
        <span><strong>{title}</strong><span>{description}</span></span>
        <span className="pi-home-arrow" aria-hidden="true">{href.startsWith('#') ? '↓' : '↗'}</span>
      </Link>)}
    </div>
  </nav>;
}
function HomePhoto({name,alt,objectPosition,sizes='(max-width: 800px) 92vw, (max-width: 1340px) 52vw, 690px'}:{name:BrandImageKey;alt:string;objectPosition:string;sizes?:string}) {
  return <div className="pi-residential-feature-image pi-home-photo-frame"><div className="pi-home-photo-core">
    <BrandImage name={name} alt={alt} objectPosition={objectPosition} showFallback sizes={sizes}/>
  </div></div>;
}
function HomeServiceBanner({item,index}:{item:HomeBanner;index:number}) {
  return <article id={item.id} className={'pi-website-banner pi-home-offer'+(index<2?' pi-home-offer-featured':'')} aria-labelledby={item.id+'-heading'}>
      <HomePhoto name={item.image} alt={item.alt} objectPosition={item.objectPosition ?? 'center 40%'} sizes={index<2?'(max-width: 640px) 92vw, (max-width: 1360px) 46vw, 625px':'(max-width: 640px) 92vw, (max-width: 920px) 45vw, (max-width: 1360px) 30vw, 415px'}/>
      <div className="pi-home-offer-content">
        <div className="pi-home-section-index"><span aria-hidden="true">{String(index + 1).padStart(2,'0')}</span><p className="eyebrow">{item.label}</p></div>
        <h3 id={item.id+'-heading'}>{item.title}</h3>
        <p>{item.copy}</p>
        <Link className="pi-inline-link" to={item.href}>{item.action} <span className="pi-home-arrow" aria-hidden="true">↗</span></Link>
      </div>
  </article>;
}
function CustomerCommitment() {
  return <section className="mkt-section pi-editorial-section" id="customer-commitment" aria-labelledby="customer-commitment-heading">
    <div className="site-container">
      <div className="pi-section-heading pi-home-stacked-heading">
        <p className="eyebrow">Our commitment to you</p><h2 id="customer-commitment-heading">What you can expect from us</h2>
        <p>We start by understanding what you need and keep you involved as the work progresses.</p>
      </div>
      <div className="pi-home-principles">
        <article><svg viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M27 15c0 6-5 10-11 10H8l-5 4v-9a10 10 0 0 1-1-5C2 9 8 4 15 4s12 5 12 11z"/><path d="M9 14h13M9 18h9"/></svg>
          <h3>We listen first</h3><p>Tell us about your property, what matters most and where you need help. We’ll talk through the options with you.</p></article>
        <article><svg viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true"><path d="M4 8h24M4 16h24M4 24h24"/><circle cx="11" cy="8" r="3" fill="white"/><circle cx="22" cy="16" r="3" fill="white"/><circle cx="14" cy="24" r="3" fill="white"/></svg>
          <h3>We adapt to your needs</h3><p>We’ll work with you to agree what support fits your property and revisit it if your needs change.</p></article>
        <article><svg viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="4" y="5" width="24" height="18" rx="4"/><path d="m9 13 5 5 9-9M12 23v5h8v-5"/></svg>
          <h3>We keep you informed</h3><p>We stay in touch about the work and keep you involved in decisions along the way.</p></article>
      </div>
    </div>
  </section>;
}
export default function Home() {
  useEffect(() => {
    const focusSection = () => {
      const id = window.location.hash.slice(1);
      if (id === 'home-services' || id === 'home-subscriptions') {
        document.getElementById(id)?.focus({preventScroll:true});
      }
    };
    focusSection();
    window.addEventListener('hashchange',focusSection);
    return () => window.removeEventListener('hashchange',focusSection);
  }, []);

  return <div className="pi-public-home pi-home-rebuild pi-home-editorial">
    <EditorialHero home eyebrow="ProInspect Property Services"
      title={'Property Solutions.\nBuilt Around You.'}
      intro="Get help with inspections, leasing and maintenance in Western Australia, or explore Co-Living and RoomShare for shared accommodation."
      image="residential" primary={{ label: 'Browse residential services', to: '/residential/services' }}
      secondary={{ label: 'Explore Our Services', to: '#home-services' }}/>
    <HomeStartingPoints/>
    <section id="home-introduction" className="mkt-section pi-editorial-section" aria-labelledby="home-introduction-heading">
      <div className="site-container">
        <div className="pi-introduction">
          <HomePhoto name="subscription-care" alt="Keys, paperwork and a tablet on a sunlit timber table overlooking a native garden" objectPosition="center 65%" />
          <div>
            <p className="eyebrow">About ProInspect</p>
            <h2 id="home-introduction-heading">One service or ongoing support</h2>
            <p>We work with landlords, investors, homeowners and property managers. Start with a single task, such as an inspection, or talk to us about ongoing support for one property or a portfolio.</p>
            <Link className="pi-inline-link" to="/about">Learn how ProInspect works</Link>
          </div>
        </div>
      </div>
    </section>
    <section id="home-services" tabIndex={-1} className="mkt-section pi-editorial-section pi-neutral" aria-labelledby="home-services-heading">
      <div className="site-container">
        <div className="pi-home-section-lead"><p className="eyebrow">Our services</p><h2 id="home-services-heading">Find the right property support</h2></div>
        <div className="pi-home-offers">{serviceBanners.map((item,index)=><HomeServiceBanner key={item.id} item={item} index={index}/>)}</div>
      </div>
    </section>
    <HomeSubscriptionTiles/>
    <section id="proinspect-approach" className="mkt-section pi-editorial-section pi-deep"><div className="site-container pi-residential-feature"><HomePhoto name="innovation" alt="Contemporary property with shaded glazing, timber screens and native landscaping" objectPosition="center 45%"/><div className="pi-residential-feature-content"><p className="eyebrow">How we work</p><h2>Service records linked to your property</h2><p>We link bookings, requests and issued reports to the property so authorised customers can find those records in their ProInspect workspace.</p><Link className="pi-inline-link" to="/about">Read about our connected approach</Link></div></div></section>
    <CustomerCommitment/>
 <section className="mkt-final-cta"><div className="site-container mkt-cta-inner">
  <div><p className="eyebrow">Get in touch</p><h2>Tell us what your property needs</h2>
   <p>Tell us what you need help with. We’ll discuss the options and confirm the next step with you.</p></div>
  <div className="actions"><Link className="button mkt-button-light" to="/contact">Contact ProInspect <span aria-hidden="true">→</span></Link></div>
 </div></section>

  </div>;
}

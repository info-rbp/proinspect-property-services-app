import { Link, useLoaderData, useSearchParams, type LoaderFunctionArgs } from 'react-router';
import { runtimeContext } from '../../../../packages/database/context';
import type { Env } from '../../../../packages/database/types';
import { publicListings } from '../../../platform/worker/features/leasing.server';
import { rentalListingReady } from '../../../platform/worker/features/rental-applications.server';
import { displayPrice, propertyUrl, safeApplicationUrl } from '../../../../packages/marketing/leasing';
import { LEASING_PROPERTY_TYPES, leasingPropertyType, leasingPropertyTypeLabel, filterLeasingListings } from '../../../../packages/marketing/leasing-property-types';
import { isLeasingDemoListing, leasingResultsUrl, leasingSearchSuffix, leasingDate, listingFacts, listingTypeName, listingInspectionLabel, listingApplicationLabel } from '../../../../packages/marketing/leasing-presentation';
import { fetchPublicMarketingListings } from '../lib/public-listing-gateway.server';
import { seo } from '../lib/seo';
import { EditorialHero } from '../components/editorial';
import { ServiceFeature, ServiceCta } from '../components/service-page';
import { ListingPhotoMedia, PhotoPlaceholder } from '../components/leasing-gallery';
import '../../../../packages/ui/leasing.css';

export const meta=()=>seo('Properties for Lease & Open Homes — Western Australia','Explore advertised residential and Co-Living properties, inspections and application information.','/leasing',{noindex:true});
const launchLeasingType=(value:unknown)=>{const type=leasingPropertyType(value);return type==='residential'||type==='co-living'?type:'';};
type Listing={id:string;kind:string;slug:string;title:string;display_address:string;suburb:string;postcode:string;price_cents:number|null;price_period:string;bedrooms:number|null;bathrooms:number|null;parking:number|null;area_sqm:number|null;available_from:string|null;application_mode:string;application_url:string|null;photo_count:number;inspection_count:number;available_inspection_count:number;next_inspection_at:string|null;demo:boolean;applicationReady:boolean|null};
export async function loader({context,request}:LoaderFunctionArgs){
 const env=context.get(runtimeContext).env as Env & { PLATFORM_ORIGIN?: string };
 const url=new URL(request.url),type=launchLeasingType(url.searchParams.get('type')),q=(url.searchParams.get('q')??'').slice(0,240);
 let rows: Omit<Listing,'demo'|'applicationReady'>[] = [];
 let unavailable=false;
 // The unified platform retains its original data access. The independent marketing
 // Worker has no database binding and uses only the existing public listing API.
 if(env.DB) rows=await publicListings(env) as unknown as typeof rows;
 else {
   try {
     rows=await fetchPublicMarketingListings(env.PLATFORM_ORIGIN,request.url);
   }catch{unavailable=true;}
 }
 const visible=rows.filter(p=>!isLeasingDemoListing(p.id)||env.APP_ENV!=='production');
 const selected=filterLeasingListings(visible.filter(p=>p.kind==='residential'||p.kind==='co-living'),type,q);
 // A directory must not promise online applications without the same readiness
 // gates as the detail page. Bound the additional D1 work for large inventories.
 let checks=0;
 const listings:Listing[]=[];
 for(const p of selected){
   const demo=isLeasingDemoListing(p.id);
   let applicationReady:boolean|null=false;
   if(!demo&&p.application_mode==='proinspect'&&!safeApplicationUrl(p.application_url)){
     applicationReady=env.DB&&checks++<6?await rentalListingReady(env,p.slug):null;
   }
   listings.push({...p,demo,applicationReady});
 }
 return {listings,unavailable};
}
function PropertyCard({property,suffix}:{property:Listing;suffix:string}){
 const url=propertyUrl(property.kind,property.slug)+suffix;
 const date=leasingDate(property.available_from);
 const facts=listingFacts(property);
 return <article className={'leasing-card pi-listing-card'+(property.demo?' pi-leasing-demo-card':'')}>
  <div className="leasing-image">{!property.demo&&property.photo_count>0?<ListingPhotoMedia key={property.id} src={'/api/public/leasing/photos/'+encodeURIComponent(property.id)+'/cover'} alt={'Photograph of '+property.title}/>:<PhotoPlaceholder text={property.demo?'Demonstration property — no listing photos':'Property photos not yet available'}/>}</div>
  <div className="pi-listing-body">
   <p className="eyebrow">{listingTypeName(property.kind)} · {property.suburb}</p>
   {property.demo&&<p className="pi-leasing-demo-label">Demonstration listing · Not available to rent</p>}
   <h3>{property.title}</h3>
   {!property.demo&&<>
    <p className="pi-leasing-address">{property.display_address}</p>
    <p className="leasing-price">{displayPrice(property.price_cents,property.price_period)}</p>
    {facts.length>0&&<ul className="pi-leasing-card-facts" aria-label="Property features">{facts.map(f=><li key={f.label}>{f.value} {f.label.toLowerCase()}</li>)}</ul>}
    {date&&<p className="pi-leasing-availability"><strong>Available from:</strong> {date}</p>}
    <div className="pi-leasing-card-status"><p>{listingInspectionLabel(property.inspection_count,property.available_inspection_count,property.next_inspection_at)}</p><p>{listingApplicationLabel(property.application_mode,Boolean(safeApplicationUrl(property.application_url)),property.applicationReady)}</p></div>
   </>}
   <Link className="pi-inline-link pi-leasing-card-link" to={url} aria-label={(property.demo?'Preview demonstration property: ':'View property, inspections & applications: ')+property.title}>{property.demo?'Preview demonstration property':'View property, inspections & applications'} <span aria-hidden="true">→</span></Link>
  </div>
 </article>;
}
const steps=[
 {title:'Search listings',copy:'Filter by property type or search by suburb, address or postcode.',path:'M22 22l-6-6M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0z'},
 {title:'Check inspection times',copy:'Open the listing to see advertised times and whether you can register.',path:'M4 7h20v16H4zM4 12h20M9 4v6M19 4v6M10 17l3 3 5-5'},
 {title:'Apply through the listing',copy:'If applications are open, follow the instructions on the property page.',path:'M6 3h12l5 5v19H6zM18 3v6h5M10 17l3 3 6-7'},
];
export default function LeasingIndex(){
 const {listings,unavailable}=useLoaderData<typeof loader>();
 const [params]=useSearchParams();
 const kind=launchLeasingType(params.get('type')),q=(params.get('q')??'').trim().slice(0,240);
 const items=filterLeasingListings(listings,kind,q),live=items.filter(p=>!p.demo),demos=items.filter(p=>p.demo);
 const selectedTypeLabel=leasingPropertyTypeLabel(kind);
 const suffix=leasingSearchSuffix(kind,q);
 return <div className="pi-leasing-page pi-landing-page">
  <EditorialHero eyebrow="Leasing" title="Find a place to rent"
    intro="Browse advertised rentals and Co-Living properties. Check the listing for inspection times and how to apply."
    image="leasing" caption="Rental properties" primary={{label:'Search rental listings',to:'#available-properties'}} secondary={{label:'View tenant information',to:'/tenants'}}
    waypoints={[
      {label:'Search rental listings',to:'#available-properties',note:'Filter by location or property type'},
      {label:'Check in to an open home',to:'/open-home/check-in',note:'For an inspection you’re attending'},
      {label:'Resume an application',to:'/rental-application/recover',note:'Return to an application you started'},
    ]}/>
  <section className="mkt-section pi-editorial-section pi-leasing-results" id="available-properties" tabIndex={-1} aria-labelledby="leasing-results-heading"><div className="site-container">
   <div className="pi-section-heading pi-leasing-heading"><p className="eyebrow">Rental search</p><h2 id="leasing-results-heading">Properties for lease</h2><p>Search by location or choose a property type. Open a listing for photos, inspections and application details.</p></div>
   <form className="leasing-filters" method="get" key={params.toString()} action="/leasing#available-properties" aria-label="Search properties for lease">
    <label>Suburb, address or postcode<input name="q" placeholder="e.g. Fremantle or 6160" maxLength={240} defaultValue={params.get('q')??''}/></label>
    <label>Property type<select name="type" defaultValue={kind}><option value="">All residential types</option>{LEASING_PROPERTY_TYPES.filter(type=>type.value==='residential'||type.value==='co-living').map(type=><option key={type.value} value={type.value}>{type.label}</option>)}</select></label>
    <button className="button" type="submit">Search properties</button>
    {(kind||q)&&<Link className="pi-inline-link pi-leasing-clear" to={leasingResultsUrl('','')}>Clear filters</Link>}
   </form>
   <p className="pi-results-count" role="status">{unavailable?'We can’t load rental listings right now.':<>{live.length} {live.length===1?'property':'properties'} {q||kind?'matching your search':'advertised'}</>}</p>
   {unavailable?<div className="panel pi-leasing-empty"><p>Try again later, or contact us for help with a listing.</p><Link className="pi-inline-link" to="/contact">Contact ProInspect</Link></div>:live.length===0?<div className="panel pi-leasing-empty"><h3>{q?`No results for “${q}”`:selectedTypeLabel?`No ${selectedTypeLabel} listings right now`:'No properties are advertised right now'}</h3><p>{q||kind?'Try another location or property type, or clear the filters to see all listings.':'Check back for new listings. Only published rentals appear here.'}</p>{(kind||q)&&<Link className="pi-inline-link" to={leasingResultsUrl('','')}>Clear filters and view all listings <span aria-hidden="true">→</span></Link>}</div>:<div className="pi-listing-grid">{live.map(property=><PropertyCard key={property.id} property={property} suffix={suffix}/>)}</div>}
   {demos.length>0&&<section className="pi-leasing-demo-section" aria-labelledby="leasing-demo-heading"><h3 id="leasing-demo-heading">Demonstration listings</h3><p>For testing the website only. These examples are not available for lease and are excluded from the available-property count.</p><div className="pi-listing-grid">{demos.map(property=><PropertyCard key={property.id} property={property} suffix={suffix}/>)}</div></section>}
  </div></section>
  <section id="roomshare-accommodation" className="mkt-section pi-editorial-section pi-neutral"><div className="site-container pi-introduction"><div><p className="eyebrow">RoomShare</p><h2>Renting a room in someone’s home</h2></div><div><p>RoomShare supports homeowners who offer suitable spare rooms in the home they live in. RoomShare listings don’t appear in this search.</p><p><Link to="/roomshare">See how RoomShare works</Link> · <Link to="/contact?topic=roomshare">Ask about RoomShare</Link></p></div></div></section>
  <section className="mkt-section pi-editorial-section pi-neutral pi-leasing-journey" aria-labelledby="leasing-journey-heading"><div className="site-container">
   <div className="pi-section-heading pi-leasing-heading"><p className="eyebrow">Inspections and applications</p><h2 id="leasing-journey-heading">From listing to application</h2></div>
   <ol className="pi-process-list">{steps.map(step=><li key={step.title}><svg viewBox="0 0 30 30" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={step.path}/></svg><h3>{step.title}</h3><p>{step.copy}</p></li>)}</ol>
   <div className="pi-leasing-note"><p>ProInspect facilitates advertised inspections on behalf of the responsible landlord or leasing agent. The responsible party sets leasing terms, application requirements and decisions. An inspection registration or expression of interest is not a rental application.</p><Link className="pi-inline-link" to="/open-home/check-in">Attending an inspection? Open home check-in <span aria-hidden="true">→</span></Link></div>
  </div></section>
  <ServiceFeature image="subscription-care" reverse eyebrow="Already started?" title="Continue your rental application">
    <p>Use the recovery page to return to an application you’ve started. The landlord or leasing agent makes the decision.</p>
    <Link className="button secondary" to="/rental-application/recover">Resume an application <span aria-hidden="true">→</span></Link>
  </ServiceFeature>
  <ServiceCta title="Need help as a tenant or resident?" copy="Find out where to ask about an inspection, report a repair or get help with your tenancy." label="View tenant and resident information" href="/tenants" secondary={{label:'Open home check-in',href:'/open-home/check-in'}}/>
 </div>;
}

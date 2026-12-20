import {Link,useLoaderData,type LoaderFunctionArgs,type MetaFunction} from 'react-router';
import {EditorialHero} from '../components/editorial';
import {WebsitePlanCards,WebsiteInclusions,WebsitePriceCalculator,WebsitePlanDisclosure,PlanPrice} from '../components/website-plans';
import {WEBSITE_PLANS,WEBSITE_PLAN_IDS,type WebsitePlanId} from '../../../../packages/marketing/website-plans';
import {seo} from '../lib/seo';
export function loader({params,request}:LoaderFunctionArgs){
 const topic=params.topic??'overview';
 if(params.topic!==undefined&&!['compare','calculator',...WEBSITE_PLAN_IDS].includes(topic))throw new Response('Not found',{status:404});
 const requested=new URL(request.url).searchParams.get('plan');
 const initial=WEBSITE_PLAN_IDS.find(k=>k===requested)??'co-living';
 return {topic,initial};
}
export const meta:MetaFunction<typeof loader>=({loaderData:d})=>d?seo(d.topic==='overview'?'Subscriptions':d.topic==='compare'?'Compare Subscription Plans':d.topic==='calculator'?'Subscription Pricing Calculator':WEBSITE_PLANS[d.topic as WebsitePlanId].name+' Subscription','Explore fixed monthly property and accommodation subscriptions.','/subscriptions'+(d.topic==='overview'?'':'/'+d.topic),{noindex:true}):[];
export default function WebsiteSubscriptions(){
 const {topic,initial}=useLoaderData<typeof loader>();
 const id=WEBSITE_PLAN_IDS.find(k=>k===topic);
 const overview=topic==='overview';
 const title=id?WEBSITE_PLANS[id].name+' Subscription':topic==='compare'?'Compare Our Subscription Plans':topic==='calculator'?'Subscription Pricing Calculator':'Monthly support for your property';
 return <div className={overview?'pi-landing-page pi-managed-landing':undefined}><EditorialHero eyebrow={overview?'Managed Solutions':'ProInspect Subscriptions'} title={title} intro={id?WEBSITE_PLANS[id].summary:overview?'Compare plans for a residential rental, a Co-Living property or a spare room in your own home. See the monthly fees and which tasks each plan covers.':'Choose the property or accommodation support that suits you. Clear recurring prices and defined service responsibilities.'} image={id==='co-living'?'co-living':'subscription-care'} breadcrumbs={overview?[{label:'Managed Solutions'}]:[{label:'Subscriptions',to:'/subscriptions'},{label:title}]} primary={{label:topic==='calculator'?'Calculate your fee':topic==='compare'?'Compare service inclusions':overview?'See plans and prices':'Explore pricing and inclusions',to:'#plan-content'}} secondary={{label:overview?'Ask about a plan':'Discuss your requirements',to:'/contact?topic=subscription'}}
 caption="Monthly property support" waypoints={overview?[
  {label:'See all three plans',to:'#plan-content',note:'Residential Outsourced, Co-Living and RoomShare'},
  {label:'Compare inclusions',to:'/subscriptions/compare',note:'Check what each plan covers'},
  {label:'Estimate the cost',to:'/subscriptions/calculator',note:'Monthly fees and annual totals'},
 ]:undefined}/>
 <section id="plan-content" tabIndex={-1} className="mkt-section pi-editorial-section"><div className="site-container">
 <nav className="pi-plan-page-nav" aria-label="Subscription pages">{[{label:'All plans',to:'/subscriptions',key:'overview'},{label:'Compare inclusions',to:'/subscriptions/compare',key:'compare'},{label:'Pricing calculator',to:'/subscriptions/calculator'+(id?'?plan='+id:''),key:'calculator'}].map(link=><Link key={link.key} to={link.to} aria-current={topic===link.key?'page':undefined}>{link.label}</Link>)}</nav>
 {id?<><p className="eyebrow">Monthly subscription</p><h2>{WEBSITE_PLANS[id].basis}</h2><PlanPrice id={id}/><p>{WEBSITE_PLANS[id].summary}</p><div className="pi-roomshare-quick-actions"><Link className="button secondary" to={'/subscriptions/calculator?plan='+id}>Calculate this plan</Link><Link className="pi-inline-link" to="/subscriptions/compare">Compare other plans</Link></div><WebsiteInclusions id={id}/></>:topic==='calculator'?<><h2>Calculate your monthly subscription.</h2><WebsitePriceCalculator key={initial} initial={initial}/></>:topic==='compare'?<><h2>Compare the service categories.</h2><WebsitePlanCards/><WebsiteInclusions/></>:<><div className="pi-section-heading"><p className="eyebrow">Plans and prices</p><h2>Choose by property type</h2><p>Check the monthly price, then open a plan for details.</p></div><WebsitePlanCards/><div className="pi-subscription-next"><div><h3>Check who handles each task</h3><p>Compare help with resident placement, maintenance and day-to-day household tasks across the three plans.</p><Link className="button secondary" to="/subscriptions/compare">Compare plan inclusions</Link></div><div><h3>Work out the cost for your property</h3><p>Choose a plan and, where relevant, enter the number of managed bedrooms to see the monthly and annual amounts and weekly equivalent.</p><Link className="button secondary" to="/subscriptions/calculator">Open the pricing calculator</Link></div></div></>}
 <div className="pi-website-disclosure"><h2>{overview?'What’s included and what’s separate':'Clear inclusions and responsibilities.'}</h2><WebsitePlanDisclosure/></div></div></section>
 <section className="mkt-final-cta"><div className="site-container mkt-cta-inner"><div><h2>{overview?'Want to talk through a plan?':'Find the right support for your property.'}</h2><p>Request a proposal. No recurring charge starts through this website.</p></div><Link className="button mkt-button-light" to={'/contact?topic='+(id==='roomshare'?'roomshare':id==='co-living'?'co-living':'subscription')}>{overview?'Ask about a subscription':'Contact Us'}</Link></div></section></div>;
}

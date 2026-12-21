import '../../../../packages/ui/contact.css';
import { useState } from 'react';
import { Form,Link,useLoaderData,useActionData,useNavigation,data,type LoaderFunctionArgs,type ActionFunctionArgs } from 'react-router';
import { runtimeContext } from '../../../../packages/database/context';
import { enquirySchema,signEnquiry } from '../../../../packages/marketing/enquiry';
import { digest } from '../../../../packages/auth/crypto';
import { SERVICE_SEEDS as SERVICES } from '../../../../packages/service-catalogue/index';
import { Field } from '../../../../packages/ui/components';
import { Turnstile } from '../../../../packages/ui/Turnstile';
import { seo } from '../lib/seo';
import { EditorialHero } from '../components/editorial';
import { HOSTED_MARKETING_ORIGIN } from '../../../../packages/marketing/website-environment';
export const meta=()=>seo('Contact ProInspect — Property Inspections & Support in WA','Talk to ProInspect about Residential property inspections, maintenance attendance and portfolio support in Western Australia.','/contact');
export function loader({request,context}:LoaderFunctionArgs) {
 const env=context.get(runtimeContext).env as Record<string,string>;
 const url=new URL(request.url),requested=url.searchParams.get('service')??'';
 const rawTopic=url.searchParams.get('topic')??'';
 const requestedTopic=rawTopic==='co-space-discovery-call'?'co-living-discovery-call':rawTopic;
 const topics:Record<string,string>={
  'open-homes':'I would like to discuss scheduled Open Home support for my Residential property.',
  'private-viewings':'I would like to discuss a private property viewing and availability.',
  'tenancy-agreements':'I would like to discuss authorised Residential tenancy agreement documentation support.',
  'incidents':'I would like to discuss incident documentation or specialist follow-up at a rental property.',
  'access':'I would like to discuss authorised access, keys and property attendance.',
  'vacate':'I would like to discuss vacate support and outgoing property inspection arrangements.',
  'bond':'I would like to discuss bond-related records and administrative support.',
  'bond-disputes':'I would like to discuss the factual records needed for a bond-related enquiry.',
  'co-living-discovery-call':'I would like to request a Co-Living discovery call about my residential property.',
  'roomshare':'I live in my home and would like to discuss offering spare bedrooms through RoomShare, household suitability and the accommodation support subscription.',
  'subscription':'I would like to discuss the fixed monthly ProInspect subscription plans and agreed inclusions.',
  'co-living':'I own or represent a residential property and would like to discuss a Co-Living suitability assessment, potential furnishing and the proposed operating arrangement.'
 };
 const initialMessage=topics[requestedTopic]??(requestedTopic?'I would like to discuss '+requestedTopic.slice(0,150)+'.':'');
 return data({requestKey:crypto.randomUUID(),serviceId:SERVICES.some(s=>s.id===requested&&s.sectors.includes('residential'))?requested:'',initialMessage,
 requestedTopic,siteKey:env.MARKETING_TURNSTILE_SITE_KEY,ready:url.origin!==HOSTED_MARKETING_ORIGIN&&Boolean(env.ENQUIRY_GATEWAY_SECRET&&(env.APP_ENV==='local'||env.MARKETING_TURNSTILE_SITE_KEY)),local:env.APP_ENV==='local'},
 {headers:{'Cache-Control':'no-store'}});
}
/** Shared submission path for both the original marketing build and the unified Worker. */
export async function submitContact({request,context}:ActionFunctionArgs,
  deliver: typeof fetch = fetch) {
 const env=context.get(runtimeContext).env as Record<string,string>;
 const fail=(message:string,status=422,fields:Record<string,string[]|undefined>={})=>data({error:message,fields,attempt:crypto.randomUUID()},{status,headers:{'Cache-Control':'no-store'}});
 const url=new URL(request.url),local=env.APP_ENV==='local'&&['localhost','127.0.0.1','[::1]'].includes(url.hostname);
 if(url.origin===HOSTED_MARKETING_ORIGIN)return fail('Sandbox enquiry submission is not yet enabled.',503);
 if(request.headers.get('Origin')!==(local?url.origin:env.APP_ORIGIN))return fail('Reload the contact page before submitting.',403);
 if(!env.ENQUIRY_GATEWAY_SECRET||env.ENQUIRY_GATEWAY_SECRET.length<32)return fail('The enquiry service is not configured yet.',503);
 if(Number(request.headers.get('Content-Length')??0)>20000)return fail('Your enquiry is too large.',413);
 const raw=await request.text();if(new TextEncoder().encode(raw).byteLength>20000)return fail('Your enquiry is too large.',413);
 const form=new URLSearchParams(raw);
 if(form.get('website'))return fail('Please submit the form directly.',422);
 const roomshare=form.get('category')==='roomshare';
 const category=roomshare?'other':form.get('category')||undefined;
 const kind=category?(['service','strata','other'].includes(String(category))?category:'portfolio'):form.get('kind');
 const parsed=enquirySchema.safeParse({...Object.fromEntries(form),kind,category,...(roomshare?{message:('RoomShare enquiry: '+String(form.get('message')??'')).slice(0,4000)}:{}),serviceId:form.get('serviceId')||undefined,consent:form.get('consent')==='yes'});
 if(!parsed.success)return fail('Check the highlighted fields.',422,parsed.error.flatten().fieldErrors);
 const target=env.PLATFORM_ORIGIN||env.APP_ORIGIN||'http://localhost:5173',host=new URL(target);
 if(!local&&host.protocol!=='https:')return fail('The enquiry service is not configured yet.',503);
 try {
  const body=JSON.stringify({input:parsed.data,origin:env.MARKETING_ORIGIN||env.APP_ORIGIN,
    clientKey:await digest(`${env.ENQUIRY_GATEWAY_SECRET}:ip:${request.headers.get('CF-Connecting-IP')||'local'}`),turnstile:form.get('turnstile')||undefined});
  const timestamp=String(Date.now());
  // Workers supports manual redirects; never forward signed contact data to a redirect target.
  const response=await deliver(`${target}/api/public/enquiries`,{method:'POST',headers:{'Content-Type':'application/json','X-Enquiry-Time':timestamp,'X-Enquiry-Signature':await signEnquiry(env.ENQUIRY_GATEWAY_SECRET,timestamp,body)},body,redirect:'manual',signal:AbortSignal.timeout(15000)});
  if(response.status>=300&&response.status<400)throw new Error('ENQUIRY_REDIRECT_REJECTED');
  const result=await response.json() as {reference?:string;message?:string;fields?:Record<string,string[]>};
  if(!response.ok)return fail(result.message||'The enquiry could not be saved. Please retry.',response.status,result.fields);
  return data({reference:result.reference},{headers:{'Cache-Control':'no-store'}});
 }catch{return fail('We could not confirm receipt. Your text remains here; retrying will not create a second enquiry.',503);}
}
export const action = submitContact;

export default function Contact() {
 const settings=useLoaderData<typeof loader>(),result=useActionData<any>(),pending=useNavigation().state!=='idle';
 const [requestKey]=useState(settings.requestKey);
 const field=(name:string)=>({'aria-invalid':!!result?.fields?.[name],'aria-describedby':result?.fields?.[name]?`${name}-error`:undefined});
 const error=(name:string)=>result?.fields?.[name]?.length?<p className="error-text" id={`${name}-error`}>{result.fields[name].join(' ')}</p>:null;
 return <div className="pi-landing-page pi-contact-landing">
  <EditorialHero eyebrow="Contact Us" title="How can we help with your property?" intro="Ask about an inspection, leasing, maintenance or ongoing support. Give us a few details so we can point you to the right next step." image="maintenance" caption="Property enquiries"
   primary={{label:settings.ready?'Go to the enquiry form':'See contact options',to:settings.ready?'#property-enquiry':'#contact-details'}}
   waypoints={[
     {label:settings.ready?'Send an enquiry':'Check the enquiry form',to:'#property-enquiry',note:settings.ready?'Tell us what you need help with':'Online submission is unavailable in this preview'},
     {label:'Email ProInspect',to:'#contact-details',note:'Find our email and service area'},
     {label:'Find tenant information',to:'/tenants',note:'Tenancy questions and repair reporting'},
   ]}/>
  <section className="section mkt-section mkt-contact-section" id="property-enquiry" tabIndex={-1} aria-labelledby="contact-form-heading"><div className="site-container contact-grid mkt-contact-grid">
   <article className="panel mkt-contact-form-panel" style={{padding:'clamp(1.125rem, 3.2vw, 2.5rem)'}}>
    {result?.reference?<div role="status" className="stack"><h2 id="contact-form-heading">We received your enquiry</h2><p>Reference <strong>{result.reference}</strong></p><p>We’ll review what you’ve shared and reply using your contact details. You haven’t booked a service or registered an account.</p><Link className="button" to="/services">Browse property services</Link></div>:<>
    <header style={{display:'grid',gap:'.65rem',maxWidth:'58ch'}}>
      <p className="eyebrow" style={{margin:0}}>Property enquiry</p>
      <h2 id="contact-form-heading" style={{margin:0}}>Tell us what you need</h2>
      <p style={{margin:0}}>Include the suburb if you know it, the service you’re asking about and what you’d like help with.</p>
    </header>
    {!settings.ready&&<p className="notice warning" role="status" style={{marginBlock:'1.25rem 0'}}>This preview can’t send enquiries. Use sample details only, or <a href="mailto:info@proinspect.systems">email ProInspect</a> for a real enquiry.</p>}
    <Form method="post" reloadDocument className="form" aria-label="Property enquiry" style={{gap:'1.75rem'}}>
      <input type="hidden" name="requestKey" value={requestKey}/>
      <div hidden aria-hidden="true"><label>Website<input name="website" tabIndex={-1} autoComplete="off"/></label></div>
      <fieldset style={{border:0,padding:0,margin:0,minInlineSize:0}}>
        <legend style={{fontSize:'1.125rem',fontWeight:700,padding:0,marginBlockEnd:'.75rem'}}>Your contact details</legend>
        <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit, minmax(min(100%, max(14rem, 40%)), 1fr))',gap:'1rem',alignItems:'start'}}>
          <div style={{minWidth:0}}><Field label="Your name" name="name"><input name="name" required minLength={2} maxLength={100} autoComplete="name" {...field('name')}/></Field>{error('name')}</div>
          <div style={{minWidth:0}}><Field label="Email address" name="email"><input name="email" required type="email" maxLength={254} autoComplete="email" {...field('email')}/></Field>{error('email')}</div>
          <Field label="Phone (optional)" name="phone"><input name="phone" maxLength={40} type="tel" autoComplete="tel"/></Field>
          <Field label="Organisation (optional)" name="organisation"><input name="organisation" maxLength={180} autoComplete="organization"/></Field>
        </div>
      </fieldset>
      <fieldset style={{border:0,padding:0,margin:0,minInlineSize:0}}>
        <legend style={{fontSize:'1.125rem',fontWeight:700,padding:0,marginBlockEnd:'.75rem'}}>About your enquiry</legend>
        <div style={{display:'grid',gap:'1rem',minWidth:0}}>
          <Field label="What would you like to discuss?" name="category"><select name="category" defaultValue={settings.serviceId?'service':settings.requestedTopic.startsWith('co-living')?'co-living':settings.requestedTopic==='roomshare'?'roomshare':settings.requestedTopic==='subscription'?'subscription':settings.requestedTopic==='maintenance'?'maintenance':'portfolio'}><option value="service">A one-off property service</option><option value="portfolio">Support for a property portfolio</option><option value="residential">Residential support</option><option value="co-living">Co-Living support</option><option value="roomshare">RoomShare support</option><option value="maintenance">Maintenance or property care</option><option value="subscription">Subscription enquiry</option><option value="other">Something else</option></select></Field>
          <div style={{minWidth:0}}><Field label="Service (optional)" name="serviceId"><select name="serviceId" defaultValue={settings.serviceId}><option value="">Help me choose</option>{SERVICES.filter(s=>s.sectors.includes('residential')).map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></Field>{error('serviceId')}</div>
          <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit, minmax(min(100%, 14rem), 1fr))',gap:'1rem',alignItems:'start'}}>
            <Field label="Suburb or locality (optional)" name="suburb"><input name="suburb" maxLength={100} autoComplete="address-level2"/></Field>
            <div style={{minWidth:0}}><Field label="Postcode (optional)" name="postcode"><input name="postcode" inputMode="numeric" pattern="[0-9]{4}" maxLength={4} autoComplete="postal-code" {...field('postcode')}/></Field>{error('postcode')}</div>
          </div>
          <div style={{minWidth:0}}><Field label="How can ProInspect help?" name="message" help="Use general property information only. Do not include keys, access codes, confidential evidence or sensitive tenant information."><textarea name="message" required minLength={15} maxLength={4000} rows={5} defaultValue={settings.initialMessage} {...field('message')}/></Field>{error('message')}</div>
        </div>
      </fieldset>
      <div style={{display:'grid',justifyItems:'start',gap:'.85rem',borderTop:'1px solid var(--mkt-line, #dce5df)',paddingBlockStart:'1.25rem',minWidth:0}}>
        <div>
          <label className="check" style={{display:'grid',gridTemplateColumns:'auto minmax(0, 1fr)',alignItems:'start',gap:'.65rem'}}><input type="checkbox" name="consent" value="yes" required/>I agree to ProInspect using these details to respond to this enquiry. This does not subscribe me to marketing.</label>{error('consent')}
          <p className="small" style={{marginBlock:'.45rem 0'}}><Link to="/privacy">Privacy information</Link>. This form is not monitored as an emergency service.</p>
        </div>
        <Turnstile key={result?.attempt||'initial'} siteKey={settings.siteKey} action="enquiry"/>
        {result?.error&&<div className="notice warning" role="alert">{result.error}</div>}
        <button className="button" disabled={pending||!settings.ready}>{pending?'Sending enquiry…':'Send enquiry'}</button>
      </div>
    </Form></>}
   </article>
   <aside className="stack mkt-contact-sidebar">
    <section className="panel mkt-contact-support-panel pi-contact-direct" id="contact-details" tabIndex={-1}><p className="eyebrow">Contact details</p><h2>Prefer to email us?</h2><a className="pi-inline-link" href="mailto:info@proinspect.systems">info@proinspect.systems <span aria-hidden="true">↗</span></a><p>ProInspect Property Services Pty Ltd<br/>ABN 52 703 550 609 · ACN 703 550 609</p><p className="small">We schedule services in approved suburbs across Perth and Peel. Ask us about other WA locations. We confirm the work, access and appointment availability before proceeding.</p></section>
    <section className="panel mkt-contact-support-panel">
     <h2>What happens after you enquire?</h2>
     <p>We’ll contact you within 2–3 business days after you send your enquiry.</p>
    </section>
    <section className="panel mkt-contact-support-panel">
     <h2>Already a Client?</h2>
     <p>Submit a request through <a href="/client">your account</a> or contact your account manager directly.</p>
    </section>
    <section className="panel mkt-contact-support-panel">
     <h2>Already a tenant?</h2>
     <p>Reach out to us through your <a href="/client">Tenancy Portal</a> or email us at <a href="mailto:tenancy@proinspect.systems" style={{overflowWrap:'anywhere'}}>tenancy@proinspect.systems</a> with your address.</p>
    </section>
   </aside>
  </div></section>
 </div>;
}

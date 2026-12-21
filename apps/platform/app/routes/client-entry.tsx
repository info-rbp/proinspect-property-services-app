import { Link, redirect, useSearchParams, type LoaderFunctionArgs } from 'react-router';
import { principal } from '../../../../packages/auth/server';
import { platformEnv } from '../../../../packages/database/context';

import './client-entry.css';

export const meta = () => [
  { title: 'Client or Tenant Sign In | ProInspect' },
  { name: 'robots', content: 'noindex,nofollow' },
];

export async function loader({ request, context }: LoaderFunctionArgs) {
  const user = await principal(request, platformEnv(context));
  if (user) throw redirect('/start');
  return null;
}

/**
 * Two clear entry choices, one existing verified-email authentication system.
 * These destinations guide the user after sign-in; neither grants membership.
 */
const signInOptions = [
  {
    title: 'Client Sign In',
    audience: 'For owners and property managers',
    description: 'Book services, track requests and find reports for the properties you manage.',
    icon: 'property',
    returnTo: '/workspaces',
  },
  {
    title: 'Tenant Sign In',
    audience: 'For invited tenants and residents',
    description: 'Use the email on your invitation to see your tenancy, inspections and shared documents.',
    icon: 'key',
    returnTo: '/start?flow=ONB-INV-CORE',
  },
] as const;

const paths = {
  property: 'M3 11 12 4l9 7M5 10v10h14V10m-9 10v-6h4v6',
  key: 'M14 14a5 5 0 1 0-4.6-7L3 13.4V17h3.6l1.3-1.3v-1.9H10l1-1a5 5 0 0 0 3 1.2Zm2.2-6h.1',
  arrow: 'M5 12h14m-6-6 6 6-6 6',
  back: 'M19 12H5m6-6-6 6 6 6',
  plus: 'M12 5v14M5 12h14',
} as const;

function EntryIcon({name}: {name: keyof typeof paths}) {
  return <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]}/></svg>;
}

function EntryIllustration() {
  return <svg className="pi-entry-art" viewBox="0 0 490 250" fill="none" aria-hidden="true">
    <g stroke="currentColor" strokeWidth=".65" opacity=".45">
      <path d="M0 218h490M15 43h460M15 132h460M72 10v227m103-227v227M315 10v227m103-227v227M245 8v232" strokeDasharray="3 6"/>
      <circle cx="245" cy="126" r="105"/><circle cx="245" cy="126" r="119" strokeDasharray="2 7"/>
      <path d="M30 232h430M102 244l143-41 143 41"/>
    </g>
    <g stroke="currentColor" strokeWidth="1.15" strokeLinejoin="round">
      <path d="M116 211V114a65 65 0 0 1 130 0v97z" fill="#245149"/>
      <path d="M128 211v-97a53 53 0 0 1 106 0v97m-95 0v-97a42 42 0 0 1 84 0v97"/>
      <path d="M244 211V96a72 72 0 0 1 144 0v115z" fill="#20463e"/>
      <path d="M255 211V96a61 61 0 0 1 122 0v115m-111 0V96a50 50 0 0 1 100 0v115"/>
      <path d="M276 211V100a40 40 0 0 1 80 0v111Z" fill="#2f6153"/>
      <path d="M286 211V102a30 30 0 0 1 60 0v109m-30-139v139m-30-91h60m-60 44h60M149 211v-96a32 32 0 0 1 64 0v96m-64-66h64m-32-62v128"/>
      <path d="M100 211h304m-316 8h328m-342 9h356" opacity=".74"/>
      <path d="M77 108v14m-7-7h14m337 35v14m-7-7h14M112 38v10m-5-5h10"/>
    </g>
    <g fill="currentColor"><circle cx="72" cy="132" r="2"/><circle cx="418" cy="43" r="2"/><circle cx="245" cy="232" r="2"/></g>
  </svg>;
}

export default function ClientEntry() {
  const [search] = useSearchParams();
  const preview = search.get('preview') === 'design';
  return (
    <main id="main" className="auth-page pi-entry-page">
      <div className="pi-entry-wrap">
        <header className="pi-entry-header">
          <div className="brand pi-entry-wordmark">ProInspect<span>Property Services</span></div>
          <Link className="pi-entry-action pi-entry-return" to="/"><EntryIcon name="back"/> Return To Website</Link>
        </header>
        <div className="pi-entry-layout">
          <div className="pi-entry-shell pi-entry-intro">
            <div className="pi-entry-intro-core">
              <div className="pi-entry-intro-copy">
                <p className="pi-entry-kicker"><span aria-hidden="true"/> ProInspect Portal</p>
                <h1>Sign in to ProInspect</h1>
                <p>Choose the portal that matches your account, or create a free client account to get started.</p>
              </div>
              <EntryIllustration/>
            </div>
          </div>
          <section className="pi-entry-options" aria-label="Ways to access ProInspect">
            <p className="pi-entry-section-label">Choose your access</p>
            {signInOptions.map((option) => (
              <article key={option.title} className="pi-entry-shell pi-entry-card">
                <div className="pi-entry-card-core">
                  <span className="pi-entry-icon"><EntryIcon name={option.icon}/></span>
                  <div className="pi-entry-card-copy">
                    <p className="pi-entry-audience">{option.audience}</p>
                    <h2>{option.title}</h2>
                    <p>{option.description}</p>
                    <Link className="pi-entry-action" to={'/signin?returnTo=' + encodeURIComponent(option.returnTo) + (preview ? '&preview=design' : '')}>
                      {option.title}<span><EntryIcon name="arrow"/></span>
                    </Link>
                  </div>
                </div>
              </article>
            ))}
            <article className="pi-entry-shell pi-entry-card pi-entry-signup">
              <div className="pi-entry-card-core">
                <span className="pi-entry-icon"><EntryIcon name="plus"/></span>
                <div className="pi-entry-card-copy">
                  <p className="pi-entry-audience">New to ProInspect?</p>
                  <h2>Client Sign Up</h2>
                  <p>Register to book inspections and keep your property records together. No subscription required.</p>
                  <Link className="pi-entry-action" to={preview ? '/signup?preview=design' : '/signup'}>Create a free client account<span><EntryIcon name="arrow"/></span></Link>
                </div>
              </div>
            </article>
          </section>
        </div>
        <nav className="pi-entry-footer" aria-label="Portal support">
          <p>Need a hand signing in? <Link to="/help-centre">Help Centre</Link></p>
          <Link to="/w/staff/operations">Admin Portal</Link>
        </nav>
      </div>
    </main>
  );
}

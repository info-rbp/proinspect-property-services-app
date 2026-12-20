import { Link } from 'react-router';
import { EditorialHero } from './editorial';
import {
  ServiceSection,
  ServiceTiles,
  SubscriptionFeature,
  ServiceFaq,
  ServiceCta,
  ServiceProcess,
  ServiceFeature,
} from './service-page';
import { SECTOR_OVERVIEWS } from '../../../../packages/marketing/sector-overviews';
import { MAINTENANCE_APPROVAL } from '../../../../packages/marketing/public-facts';
export function MaintenanceLanding() {
  return (
    <div className="pi-landing-page">
      <EditorialHero
        eyebrow="Property maintenance"
        title="Repairs and property upkeep"
        intro="Get help checking a reported issue, planning routine care or coordinating an approved contractor. We confirm the work, access and costs before it starts."
        image="maintenance"
        primary={{ label: 'See maintenance services', to: '#maintenance-solutions' }}
        secondary={{ label: 'Ask about maintenance', to: '/contact?topic=maintenance' }}
        caption="Property care"
        waypoints={[
          {label:'Choose a maintenance service',to:'#maintenance-solutions',note:'Site visits, routine care and contractors'},
          {label:'Check who approves work',to:'#property-care-process',note:'From the request to the completion record'},
          {label:'Report an issue as a tenant',to:'/tenants#maintenance-help',note:'Find the right reporting channel'},
        ]}
      />
      <ServiceSection
        id="maintenance-solutions"
        eyebrow="Maintenance solutions"
        title="What needs attention?"
        intro="Choose a single task or discuss a recurring scope. Availability, authority, access and costs are confirmed before work starts."
      >
        <ServiceTiles
          items={[
            {
              title: 'Help with an unexpected issue',
              image: 'maintenance',
              copy: 'Arrange an authorised site visit to document the problem and help decide what comes next.',
              icon: 'tools',
              href: '/services/maintenance-attendance',
              action: 'Explore maintenance attendance',
            },
            {
              title: 'Preventative property care',
              image: 'residential',
              copy: 'Discuss condition checks and planned care that bring emerging maintenance needs to your attention.',
              icon: 'calendar',
              href: '/contact?topic=preventative-care',
              action: 'Discuss planned care',
            },
            {
              title: 'Contractor coordination',
              image: 'maintenance',
              copy: 'Coordinate quotes, qualified trades and lawful access for work the responsible person has approved.',
              icon: 'people',
              href: '/residential/services/maintenance-management',
              action: 'Explore maintenance management',
            },
            {
              title: 'General property care',
              image: 'maintenance',
              copy: 'Agree safe minor tasks, property presentation, gardens and waste support. Regulated work stays with qualified trades.',
              icon: 'home',
              href: '/contact?topic=property-care',
              action: 'Discuss property care',
            },
          ]}
        />
      </ServiceSection>
      <ServiceSection
        eyebrow="Property care across our services"
        title="Maintenance for rentals and shared homes"
        neutral
      >
        <ServiceTiles
          items={[
            {
              title: 'Residential',
              image: 'residential',
              copy: 'Rental maintenance and property presentation for authorised owners and agencies.',
              icon: 'home',
              href: '/residential',
              action: 'Residential support',
            },
            {
              title: 'Co-Living',
              image: 'co-living',
              copy: 'Shared facilities and resident-reported concerns within the agreed operating arrangement.',
              icon: 'people',
              href: '/co-living',
              action: 'Co-Living information',
            },
          ]}
        />
      </ServiceSection>
      <ServiceSection
        id="property-care-process"
        eyebrow="Connected property care"
        title="How we handle a maintenance request"
        intro="Keep the reported issue, work approvals and completion records together."
      >
        <ServiceProcess steps={[
          {title:'Understand the issue',copy:'Record the location, visible conditions and safe access requirements. Identify when a qualified specialist is needed.'},
          {title:'Agree the work',copy:MAINTENANCE_APPROVAL + ' There is no automatic spending allowance; variations need approval too.'},
          {title:'Coordinate attendance',copy:'Arrange authorised access and appropriate contractors. Regulated repairs and specialist certification remain with qualified providers.'},
          {title:'Record the outcome',copy:'Review visible completion, retain the relevant records and identify outstanding items requiring a further decision.'},
        ]}/>
      </ServiceSection>
      <ServiceFeature image="innovation" tone="deep" eyebrow="Completion records" title="Check what was done">
        <p>Retain the request, approved scope and relevant observations in the authorised property context. Completed works evidence does not replace specialist certification or approval of further costs.</p>
        <Link className="pi-inline-link" to="/services/completed-works-inspection">Explore completed works inspections <span aria-hidden="true">↗</span></Link>
      </ServiceFeature>
      <section className="mkt-section pi-editorial-section pi-neutral">
        <div className="site-container pi-assistance-notice">
          <div>
            <p className="eyebrow">Tenants and residents</p>
            <h2>Reporting an issue at home?</h2>
            <p>
              Use your property’s nominated reporting channel or authorised tenant workspace. Follow
              the urgent-repair instructions from your responsible landlord or manager. This website
              is not an emergency reporting service.
            </p>
          </div>
          <Link className="button secondary" to="/tenants#maintenance-help">
            Find tenant maintenance help <span aria-hidden="true">→</span>
          </Link>
        </div>
      </section>
      <SubscriptionFeature kind="maintenance" />
      <ServiceFaq questions={SECTOR_OVERVIEWS.maintenance.questions} />
      <ServiceCta
        title="Tell us what needs fixing or checking"
        copy="Describe the issue or the regular care you need. We’ll discuss the work and approvals before anything goes ahead."
        label="Enquire about maintenance"
        href="/contact?topic=maintenance"
      />
    </div>
  );
}

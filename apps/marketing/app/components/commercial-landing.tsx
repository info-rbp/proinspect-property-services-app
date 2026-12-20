import { Link } from 'react-router';
import { EditorialHero } from './editorial';
import {
  ServiceSection,
  ServiceTiles,
  ServiceFeature,
  ServiceProcess,
  SubscriptionFeature,
  ServiceFaq,
  ServiceCta,
} from './service-page';
export function CommercialLanding() {
  return (
    <div className="pi-landing-page">
      <EditorialHero
        eyebrow="Commercial property services"
        title="Planned support for commercial property"
        intro="See what we’re considering for offices, shops and other commercial premises, from condition records to contractor coordination. You can enquire, but commercial bookings and paid plans aren’t open."
        image="commercial"
        primary={{ label: 'Enquire about your premises', to: '/contact' }}
        secondary={{ label: 'See proposed services', to: '#commercial-solutions' }}
        caption="Commercial premises"
        waypoints={[
          {label:'See proposed services',to:'#commercial-solutions',note:'Inspections, access and maintenance'},
          {label:'Find your property type',to:'#property-types',note:'Offices, retail and other premises'},
          {label:'Ask a question',to:'#questions',note:'Availability, approvals and plans'},
        ]}
      />
      <ServiceSection
        id="commercial-solutions"
        eyebrow="Our commercial solutions"
        title="What we’re considering"
        intro="These services are still under review. Use this list to guide an enquiry, not to book work."
      >
        <ServiceTiles
          items={[
            {
              title: 'Property inspections',
              image: 'commercial',
              copy: 'Discuss condition records, routine observations and handover information appropriate to your premises.',
              icon: 'report',
            },
            {
              title: 'Operational support',
              image: 'innovation',
              copy: 'Explore agreed site attendance, property records and day-to-day coordination around your business requirements.',
              icon: 'building',
            },
            {
              title: 'Tenant liaison',
              image: 'co-working',
              copy: 'Consider practical communication and follow-up within an agreed authority. Lease and tenancy decisions remain with the responsible parties.',
              icon: 'people',
            },
            {
              title: 'Maintenance coordination',
              image: 'maintenance',
              copy: 'Discuss planned care, quotations, qualified contractors and authorised access. Expenditure needs approval before work proceeds.',
              icon: 'tools',
            },
            {
              title: 'Access and handovers',
              image: 'subscription-care',
              copy: 'Explore arrangements for authorised attendance, keys and occupancy changes with clear instructions and records.',
              icon: 'keys',
            },
            {
              title: 'Other property needs',
              image: 'commercial',
              copy: 'Tell us about a specific property challenge so suitability, scope and availability can be assessed.',
              icon: 'message',
            },
          ]}
        />
      </ServiceSection>
      <ServiceSection
        id="property-types"
        eyebrow="Your premises"
        title="The premises we can discuss"
        intro="These property types are discussion areas. Suitability and service scope must be confirmed for each property."
        neutral
      >
        <ServiceTiles
          items={[
            {
              title: 'Office & professional spaces',
              image: 'commercial',
              copy: 'Offices, professional suites and business premises.',
              icon: 'building',
            },
            {
              title: 'Retail & commercial premises',
              image: 'commercial',
              copy: 'Retail stores, showrooms and customer-facing properties.',
              icon: 'home',
            },
            {
              title: 'Industrial & warehousing',
              image: 'construction',
              copy: 'Warehouses, workshops and light industrial premises.',
              icon: 'tools',
            },
            {
              title: 'Shared & flexible workspaces',
              image: 'co-working',
              copy: 'Co-Working environments and flexible commercial spaces.',
              icon: 'people',
            },
          ]}
        />
      </ServiceSection>
      <ServiceSection eyebrow="Planning the work" title="What we’d need to agree first"
        intro="Discuss how inspection observations, maintenance history and operational records could support the people responsible for your premises.">
        <ServiceProcess steps={[
          {title:'Understand the requirement',copy:'Start with the premises, operating hours, people and practical outcomes that matter to your business.'},
          {title:'Agree the boundaries',copy:'Confirm authority, lawful access, communication, scope and separately approved expenditure before work.'},
          {title:'Keep the right people informed',copy:'Plan clear updates and property records for authorised parties, with private information restricted to the appropriate workspace.'},
        ]}/>
      </ServiceSection>
      <ServiceFeature
        image="co-working"
        tone="deep"
        eyebrow="Co-Working"
        title="Could your premises suit a shared workspace?"
      >
        <p>
          Explore whether your premises could suit flexible working, shared facilities or a new
          workspace layout. Property suitability, permissions, establishment costs and operating
          requirements need assessment before any project proceeds.
        </p>
        <p>
          The dedicated Co-Working page is introductory. Detailed services remain under development.
        </p>
        <Link className="pi-inline-link" to="/co-spaces/co-working">
          Explore Co-Working <span aria-hidden="true">↗</span>
        </Link>
      </ServiceFeature>
      <SubscriptionFeature kind="commercial" />
      <ServiceSection
        eyebrow="Our commitment to your business"
        title="Access, operating hours and approvals"
      >
        <ServiceTiles
          items={[
            {
              title: 'Practical understanding',
              copy: 'Discuss the needs of your premises and the people using them before agreeing a scope.',
              icon: 'building',
            },
            {
              title: 'Flexible planning',
              copy: 'Consider access, occupancy and operating hours when assessing possible support.',
              icon: 'calendar',
            },
            {
              title: 'Clear communication',
              copy: 'Know what is proposed, who decides and what requires further approval.',
              icon: 'message',
            },
          ]}
        />
      </ServiceSection>
      <ServiceFaq
        questions={[
          [
            'Can I book commercial services online?',
            'No. This page is informational. Commercial bookings, new commercial service acquisition and paid plans are not activated. Contact ProInspect to discuss your requirements.',
          ],
          [
            'Are all property types supported?',
            'No service availability is promised here. Property suitability, location, access, qualifications and the proposed scope must be reviewed first.',
          ],
          [
            'Who approves work and expenditure?',
            'The authorised owner or responsible manager retains approval. Scope, charges, variations and qualified-trade requirements must be agreed before work proceeds.',
          ],
          [
            'Are subscription prices or inclusions confirmed?',
            'The Commercial Property Support Subscription is still a concept. No new price, inclusion, contract term or payment arrangement is established by this page.',
          ],
        ]}
      />
      <ServiceCta
        title="Tell us about your premises"
        copy="Include the property type, how it’s used and the work you’d like to discuss."
        label="Enquire about commercial support"
      />
    </div>
  );
}

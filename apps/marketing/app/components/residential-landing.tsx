import { Link } from 'react-router';
import { RESIDENTIAL_CATEGORIES } from '../../../../packages/marketing/residential-categories';
import { EditorialHero } from './editorial';
import { IllustrativeReport } from './marketing-ui';
import {
  ServiceSection,
  ServiceTiles,
  SubscriptionFeature,
  ServiceProcess,
  ServiceFeature,
  ServiceFaq,
  ServiceCta,
  type ServiceIconName,
} from './service-page';

const questions: [string, string][] = [
  [
    'Do I need a subscription to book a Property Condition Report?',
    'No. You can request one report as an individual service or consider a Residential subscription separately. Exact booking availability and price are confirmed before the service proceeds.',
  ],
  [
    'Where do you work?',
    'Scheduled services cover approved suburbs across Perth and Peel. Other locations across Western Australia may be considered on request, subject to travel and staff availability.',
  ],
  [
    'Can you deal with tenants on my behalf?',
    'We can manage ordinary communication and attendance within an agreed scope and authority. Your landlord or property manager retains tenancy, statutory and expenditure decisions.',
  ],
  [
    'How do I book a service?',
    'Create a free account, add an authorised property and choose an eligible service. Available appointments can be selected where booking is enabled; other requests require a confirmed scope or quotation.',
  ],
];
export function ResidentialLanding() {
  return (
    <div className="pi-landing-page">
      <EditorialHero
        eyebrow="Residential property services"
        title="Help looking after your rental"
        intro="Arrange an inspection, get help with a handover or discuss ongoing support. We work with private landlords and property management agencies."
        image="residential"
        primary={{ label: 'Browse residential services', to: '#residential-services' }}
        secondary={{ label: 'Ask about your rental', to: '/contact' }}
        caption="Residential rentals"
        waypoints={[
          {label:'Find a service',to:'#residential-services',note:'Inspections, open homes and more'},
          {label:'Find support for your role',to:'#residential-audiences',note:'For landlords and agencies'},
          {label:'See monthly support',to:'#subscription-support',note:'Residential Outsourced pricing and scope'},
        ]}
      />
      <ServiceSection
        id="residential-services"
        eyebrow="Residential services"
        title="What do you need help with?"
        intro="Choose a task to see what it covers and how to request it."
        neutral
      >
        <ServiceTiles
          items={RESIDENTIAL_CATEGORIES.map((item, i) => ({
            title: item.title,
            copy: item.intro,
            image: item.image,
            href: '/residential/services/' + item.slug,
            action: 'Explore ' + item.title,
            icon: (
              [
                'report',
                'home',
                'people',
                'tools',
                'keys',
                'report',
                'report',
                'message',
              ] as ServiceIconName[]
            )[i],
          }))}
        />
      </ServiceSection>
      <ServiceSection id="residential-audiences" eyebrow="Who we support" title="For landlords and property managers">
        <ServiceTiles
          items={[
            {
              title: 'Private landlords',
              image: 'residential',
              copy: 'Manage your own rental and get help with specific tasks, such as inspections or site visits.',
              icon: 'home',
              href: '/who-we-help/private-landlords',
              action: 'Support for private landlords',
            },
            {
              title: 'Property management agencies',
              image: 'subscription-care',
              copy: 'Get help with site visits and reports when your team needs it. You set the instructions and agree what we can do.',
              icon: 'people',
              href: '/who-we-help/property-management-agencies',
              action: 'Support for agencies',
            },
          ]}
        />
      </ServiceSection>
      <ServiceSection eyebrow="How it works" title="From your request to the final report">
        <ServiceProcess steps={[
          {title:'Tell us what you need',copy:'Choose a service and share the property details you’re authorised to provide.'},
          {title:'Confirm the details',copy:'Agree the work, lawful access, fees and an available time.'},
          {title:'We do the agreed work',copy:'We follow the instructions you’ve confirmed.'},
          {title:'Review your records',copy:'Find issued reports and observations in your authorised workspace.'},
        ]}/>
      </ServiceSection>
      <ServiceFeature tone="deep" eyebrow="Property records" title="Find reports against the right property" media={<IllustrativeReport compact />}>
        <p>Our own property-services platform brings authorised bookings, work orders, inspection observations and issued reports together, with information connected to the right property.</p>
        <p>Inspection reports are reviewed before issue. The exact content, template and any statutory requirements depend on the service commissioned.</p>
        <Link className="pi-inline-link" to="/example-reports">View Example Inspection Reports <span aria-hidden="true">↗</span></Link>
        <p className="pi-residential-note">Illustrative example only; not an issued statutory form.</p>
      </ServiceFeature>
      <SubscriptionFeature />
      <ServiceSection eyebrow="Our commitment to you" title="Support that works around your needs.">
        <ServiceTiles
          items={[
            {
              title: 'Choose your level of support',
              copy: 'Start with one service or discuss ongoing support. We confirm the price, scope and availability before work proceeds.',
              icon: 'report',
            },
            {
              title: 'Keep decisions in your hands',
              copy: 'Your landlord or property manager retains tenancy, statutory and expenditure decisions. Work follows the agreed authority and lawful access arrangements.',
              icon: 'keys',
            },
            {
              title: 'Stay connected',
              copy: 'Keep relevant observations, approved tasks and issued reports available to the people authorised for your property.',
              icon: 'message',
            },
          ]}
        />
      </ServiceSection>
      <ServiceFaq questions={questions}><Link className="button secondary" to="/help-centre">Visit Our Help Centre <span aria-hidden="true">→</span></Link></ServiceFaq>
      <ServiceCta title="Not sure which service to choose?" copy="Tell us what’s happening at the rental and what you need help with." label="Contact ProInspect" href="/contact"/>
    </div>
  );
}

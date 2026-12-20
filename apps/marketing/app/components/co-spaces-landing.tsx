import { Link } from 'react-router';
import { EditorialHero } from './editorial';
import { ServiceSection, ServiceFeature, SubscriptionFeature, ServiceCta, ServiceProcess, ServiceTiles } from './service-page';
export function CoSpacesLanding() {
  return (
    <div className="pi-landing-page">
      <EditorialHero
        eyebrow="ProInspect Co-Spaces"
        title="Set up and look after a shared home"
        intro="Find out what’s involved in Co-Living, from furnishing a suitable property to looking after residents and common areas. Looking for a room? Start with the current listings."
        image="co-living"
        primary={{ label: 'Explore Co-Living', to: '#co-spaces-solutions' }}
        secondary={{ label: 'Browse Co-Living listings', to: '/leasing?type=co-living' }}
        caption="Shared living"
        waypoints={[
          {label:'Read about Co-Living',to:'/co-living',note:'For owners and operators'},
          {label:'Plan the property setup',to:'/co-living/property-setup',note:'Layout, furnishings and shared facilities'},
          {label:'Find a room',to:'#available-spaces',note:'See where to browse advertised rooms'},
        ]}
      />
      <ServiceSection
        id="co-spaces-solutions"
        eyebrow="For property owners"
        title="Co-Living support, room by room"
      >
        <ServiceTiles items={[
          {title:'Co-Living', image:'co-living', copy:'Get help preparing a suitable shared home, supporting residents and caring for common areas. What we do depends on the arrangement you agree to.', href:'/co-living',action:'See how Co-Living works'},

        ]}/>
      </ServiceSection>
      <ServiceFeature
        image="innovation"
        tone="deep"
        eyebrow="Property setup"
        title="Is the property right for shared living?"
      >
        <p>
          Start with the floor plan: where residents sleep, what they’ll share and how they’ll get in and out. Then consider furnishings and who’ll look after the shared areas.
        </p>
        <p>
          Permissions, costs and operating responsibilities need a property-specific assessment. No
          occupancy level or financial return is guaranteed.
        </p>
        <Link className="pi-inline-link" to="/co-living/property-setup">
          Read the Co-Living setup guide <span aria-hidden="true">↗</span>
        </Link>
      </ServiceFeature>
      <ServiceSection
        eyebrow="From property to shared space"
        title="What to decide before opening a shared home"
      >
        <ServiceProcess steps={[
          {title:'Explore suitability',copy:'Discuss the property, proposed use, likely occupants and required permissions.'},
          {title:'Plan the establishment',copy:'Agree the layout, furnishings, shared facilities, budget and responsibilities before any work.'},
          {title:'Confirm ongoing support',copy:'Define the operating arrangement and authorised communication, care and access pathways.'},
        ]}/>
      </ServiceSection>
      <SubscriptionFeature kind="co-spaces" />
      <ServiceSection
        id="available-spaces"
        eyebrow="Looking for a space?"
        title="Rooms currently advertised"
        intro="Check each listing for availability and the leasing contact. If there’s nothing listed, no rooms are currently advertised here."
      >
        <div className="actions">
          <Link className="button secondary" to="/leasing?type=co-living">
            Browse Co-Living listings <span aria-hidden="true">→</span>
          </Link>
        </div>
      </ServiceSection>
      <ServiceSection eyebrow="Our commitment" title="Shared spaces, considered carefully." neutral>
        <ServiceTiles items={[{title:"Comfort",copy:"Consider the needs of the people using the space.",icon:"home"},{title:"Flexibility",copy:"Agree a suitable property-specific arrangement before proceeding.",icon:"building"},{title:"Privacy",copy:"Keep private information and access restricted to authorised relationships.",icon:"keys"}]}/>
      </ServiceSection>
      <ServiceCta
        title="Considering Co-Living for your property?"
        copy="Tell us about the property and what you’re planning. We can discuss what needs to be checked first."
        label="Ask about Co-Living"
        href="/contact?topic=co-living"
      />
    </div>
  );
}

import { Link } from 'react-router';
import { BrandImage, type BrandImageKey } from './brand-image';
import './home-subscription-tiles.css';

type SubscriptionTile = {
  id: string;
  title: string;
  description: string;
  audience: string;
  image: BrandImageKey;
  href: string;
};

const subscriptions: SubscriptionTile[] = [
  {
    id: 'residential-outsourced',
    title: 'Residential Outsourced',
    audience: 'Landlords and property managers',
    description:
      'Comprehensive outsourced property and tenancy support for conventional residential rentals.',
    image: 'residential',
    href: '/subscriptions/residential-outsourced',
  },
  {
    id: 'co-living',
    title: 'Co-Living',
    audience: 'Investment property owners',
    description:
      'Property, household and individual resident management for suitable shared accommodation.',
    image: 'co-living',
    href: '/subscriptions/co-living',
  },
];

function ArrowIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="18"
      height="18"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M5 12h14" />
      <path d="m12 5 7 7-7 7" />
    </svg>
  );
}

function SubscriptionCard({ subscription }: { subscription: SubscriptionTile }) {
  return (
    <article className="pi-subscription-tile">
      <div className="pi-subscription-tile-image">
        <BrandImage
          name={subscription.image}
          sizes="(max-width: 767px) 90vw, (max-width: 1200px) 45vw, 580px"
          objectPosition="center"
        />
      </div>
      <div className="pi-subscription-tile-content">
        <p className="pi-subscription-audience">{subscription.audience}</p>
        <h3>{subscription.title}</h3>
        <p className="pi-subscription-description">{subscription.description}</p>
        <div className="pi-subscription-tile-footer">
          <Link
            to={subscription.href}
            className="pi-subscription-tile-link"
            aria-label={`Explore the ${subscription.title} subscription`}
          >
            <span>Explore plan</span>
            <span className="pi-subscription-arrow"><ArrowIcon /></span>
          </Link>
        </div>
      </div>
    </article>
  );
}

export function HomeSubscriptionTiles() {
  return (
    <section
      id="home-subscriptions"
      tabIndex={-1}
      className="mkt-section pi-editorial-section pi-home-subscriptions"
      aria-labelledby="home-subscriptions-heading"
    >
      <div className="site-container">
        <div className="pi-subscription-section-header">
          <div className="pi-subscription-section-copy">
            <p className="eyebrow">ProInspect Subscriptions</p>
            <h2 id="home-subscriptions-heading">Ongoing support for your property.</h2>
            <p className="pi-subscription-section-intro">
              Explore our subscription plans, designed to simplify property operations
              and provide ongoing professional support.
            </p>
          </div>
          <Link to="/subscriptions" className="button pi-subscription-view-all">
            Explore Our Subscriptions <ArrowIcon />
          </Link>
        </div>
        <div className="pi-home-subscription-grid">
          {subscriptions.map((subscription) => (
            <SubscriptionCard key={subscription.id} subscription={subscription} />
          ))}
        </div>
      </div>
    </section>
  );
}

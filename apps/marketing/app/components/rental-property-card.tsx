import type { rentalPage } from '../../../platform/worker/features/rental-applications.server';
import { displayPrice } from '../../../../packages/marketing/leasing';
import { leasingDate, listingFacts } from '../../../../packages/marketing/leasing-presentation';
import { ListingPhotoMedia } from './leasing-gallery';

type Property = Awaited<ReturnType<typeof rentalPage>>['property'];

export function RentalPropertyCard({ property, reference }: { property: Property; reference?: string }) {
  const ad = property.advertisement;
  const available = leasingDate(ad?.available_from);
  const facts = ad ? listingFacts({ ...ad, kind: 'residential' }) : [];
  const locality = [property.suburb, 'WA', property.postcode].filter(Boolean).join(' ');
  return (
    <section className="tenancy-panel rental-listing" aria-label="Property overview">
      {ad?.cover_id && (
        <figure>
          <ListingPhotoMedia
            key={ad.cover_id}
            src={'/api/public/leasing/photos/' + encodeURIComponent(ad.cover_id)}
            alt={property.title}
            priority
          />
        </figure>
      )}
      <div className="tenancy-property">
        <div className="tenancy-row">
          <span className="tenancy-kicker">Property overview</span>
          <span className="rental-state">Residential</span>
        </div>
        <h2>{property.title}</h2>
        <p>
          {property.address}
          {!property.address.toLowerCase().includes(property.suburb.toLowerCase()) && ', ' + locality}
        </p>
        <dl>
          {ad && (
            <>
              <dt>Advertised rent</dt>
              <dd>{displayPrice(ad.price_cents, ad.price_period)}</dd>
            </>
          )}
          {available && (
            <>
              <dt>Available from</dt>
              <dd>{available}</dd>
            </>
          )}
          {facts.length > 0 && (
            <>
              <dt>Property features</dt>
              <dd>
                {facts
                  .map(({ label, value }) =>
                    label === 'Floor area' ? value : value + ' ' + label.toLowerCase(),
                  )
                  .join(' · ')}
              </dd>
            </>
          )}
          {property.agentName && (
            <>
              <dt>Leasing representative</dt>
              <dd>{property.agentName}</dd>
            </>
          )}
          {reference && (
            <>
              <dt>Application reference</dt>
              <dd>{reference}</dd>
            </>
          )}
        </dl>
      </div>
    </section>
  );
}

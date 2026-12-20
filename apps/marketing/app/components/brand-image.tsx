import { useState } from 'react';
import residentialSmall from './images/residential-small.webp';
import residential from './images/residential.webp';
import residentialInteriorSmall from './images/residential-interior-small.webp';
import residentialInterior from './images/residential-interior.webp';
import roomshareBedroomSmall from './images/roomshare-bedroom-small.webp';
import roomshareBedroom from './images/roomshare-bedroom.webp';
import commercialSmall from './images/commercial-small.webp';
import commercial from './images/commercial.webp';
import strataSmall from './images/strata-small.webp';
import strata from './images/strata.webp';
import coLivingSmall from './images/co-living-small.webp';
import coLiving from './images/co-living.webp';
import constructionSmall from './images/construction-small.webp';
import construction from './images/construction.webp';
import leasingSmall from './images/leasing-small.webp';
import leasing from './images/leasing.webp';
import maintenanceSmall from './images/maintenance-small.webp';
import maintenance from './images/maintenance.webp';
import coworking from './images/co-working.jpg';
import coworkingSmall from './images/co-working-small.jpg';
import modular from './images/modular.jpg';
import modularSmall from './images/modular-small.jpg';
import innovation from './images/innovation.jpg';
import innovationSmall from './images/innovation-small.jpg';
import subscriptionCare from './images/subscription-care.jpg';
import subscriptionCareSmall from './images/subscription-care-small.jpg';

const optimised = import.meta.glob<string>('./images/{co-working,modular,innovation,subscription-care}*.webp', { eager: true, query: '?url', import: 'default' });
const imageSource = (name: string, fallback: string) => optimised['./images/' + name + '.webp'] ?? fallback;
const imagery = {
  residential: {
    src: residential,
    small: residentialSmall,
    alt: 'Limestone home with a shaded entrance and native garden',
  },
  'residential-interior': {
    src: residentialInterior,
    small: residentialInteriorSmall,
    alt: 'Bright open-plan Western Australian rental living and dining room with timber flooring and natural light',
  },
  'roomshare-bedroom': {
    src: roomshareBedroom,
    small: roomshareBedroomSmall,
    alt: 'Sunlit private spare bedroom prepared for shared household living in a suburban home',
  },
  commercial: {
    src: commercial,
    small: commercialSmall,
    alt: 'Contemporary commercial building with a landscaped entrance',
  },
  strata: {
    src: strata,
    small: strataSmall,
    alt: 'Apartment buildings around a landscaped shared courtyard',
  },
  'co-living': {
    src: coLiving,
    small: coLivingSmall,
    alt: 'Welcoming shared kitchen, dining and living space',
  },
  'co-working': {
    src: imageSource('co-working', coworking), small: imageSource('co-working-small', coworkingSmall),
    alt: 'Contemporary co-working office with oak desks, greenery and natural daylight',
  },
  modular: {
    src: imageSource('modular', modular), small: imageSource('modular-small', modularSmall),
    alt: 'Modern modular building with timber cladding and native landscaping',
  },
  innovation: {
    src: imageSource('innovation', innovation), small: imageSource('innovation-small', innovationSmall),
    alt: 'Contemporary property with shaded glazing, timber screens and native landscaping',
  },
  'subscription-care': {
    src: imageSource('subscription-care', subscriptionCare), small: imageSource('subscription-care-small', subscriptionCareSmall),
    alt: 'Property-care setting with keys, documents and a tablet on a sunlit timber table',
  },
  construction: {
    src: construction,
    small: constructionSmall,
    alt: 'Residential construction site with unfinished walls and roof framing',
  },
  leasing: {
    src: leasing,
    small: leasingSmall,
    alt: 'Light-filled apartment living room opening onto a garden courtyard',
  },
  maintenance: {
    src: maintenance,
    small: maintenanceSmall,
    alt: 'Well maintained timber window and entrance against a limestone wall',
  },
};

export type BrandImageKey = keyof typeof imagery;

export function BrandImage({
  name,
  priority = false,
  className = '',
  alt,
  objectPosition,
  showFallback = false,
  sizes = '(max-width: 600px) 94vw, (max-width: 800px) 85vw, (max-width: 1320px) 50vw, 630px',
}: {
  name: BrandImageKey;
  priority?: boolean;
  className?: string;
  alt?: string;
  objectPosition?: string;
  showFallback?: boolean;
  sizes?: string;
}) {
  const [failedSource, setFailedSource] = useState<string>();
  const description = alt ?? imagery[name].alt;
  const originalConcept = name === 'co-working' || name === 'modular' || name === 'innovation' || name === 'subscription-care';
  if (showFallback && failedSource === imagery[name].src)
    return <div className="pi-home-photo-fallback" role="img" aria-label={description}>Property photo unavailable</div>;
  return (
    <img
      className={'pi-brand-image ' + className}
      src={imagery[name].src}
      alt={description}
      srcSet={imagery[name].small + ' 600w, ' + imagery[name].src + (originalConcept ? ' 1152w' : ' 1200w')}
      sizes={sizes}
      width={originalConcept ? 1152 : 1200}
      height={originalConcept ? 896 : 800}
      style={objectPosition ? { objectPosition } : undefined}
      loading={priority ? 'eager' : 'lazy'}
      fetchPriority={priority ? 'high' : 'auto'}
      decoding={priority ? "auto" : "async"}
      onError={showFallback ? () => setFailedSource(imagery[name].src) : undefined}
    />
  );
}

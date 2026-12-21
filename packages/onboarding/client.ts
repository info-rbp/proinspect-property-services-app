import { z } from 'zod';
import { email, addressKey } from '../validation/index.ts';
const text = z.string().trim().min(1).max(250);
export const entities = ['Pty Ltd', 'Trust', 'Partnership', 'Sole trader', 'Other'] as const;
export const details = (agency: boolean) =>
  z
    .object({
      firstName: text,
      lastName: text,
      phone: text,
      email,
      billingAddress: text,
      company: z
        .object({
          businessName: text.min(2),
          entityType: z.enum(entities),
          abn: text,
          acn: text.or(z.literal('')).optional(),
          registeredAddress: text,
          billingAddress: text,
          accountsEmail: email,
        })
        .optional(),
    })
    .refine((v) => !agency || !!v.company);
export const choices = {
  type: ['House', 'Apartment', 'Unit', 'Townhouse', 'Villa', 'Duplex', 'Studio', 'Other'],
  occupancy: ['unknown', 'vacant', 'tenanted', 'upcoming'],
  furnishing: ['unknown', 'unfurnished', 'part_furnished', 'furnished'],
} as const;
const address = text.refine(
  (v) => !/\b(?:lock\s?box|alarm|access|gate|key\s?safe)\s*(?:code|pin|#|:)\s*[:#-]?\s*\d/i.test(v),
);
const count = z.coerce.number().int().min(0).max(40).default(0);
export const property = z
  .object({
    street: address,
    suburb: address,
    state: z.literal('WA').default('WA'),
    postcode: z.string().regex(/^\d{4}$/),
    type: z.enum(choices.type).default('House'),
    relationship: z.enum(['managing_agent', 'owner_self_managed']).default('owner_self_managed'),
    occupancy: z.enum(choices.occupancy).default('unknown'),
    furnishing: z.enum(choices.furnishing).default('unknown'),
    bedrooms: count,
    bathrooms: count,
    ensuites: count,
    separate_toilets: count,
    car_spaces: count,
  })
  .refine((p) => p.ensuites <= p.bathrooms);
export type Property = z.infer<typeof property>;
export const key = (p: Property) => addressKey(p.street, p.suburb, p.postcode);
export const columns =
  'street,suburb,state,postcode,type,relationship,occupancy,furnishing,bedrooms,bathrooms,ensuites,separate_toilets,car_spaces'.split(
    ',',
  ) as (keyof Property)[];
export function exportCsv(rows: Property[]) {
  return [
    columns.join(','),
    ...rows.map((row) =>
      columns
        .map(
          (k) =>
            '"' +
            String(row[k])
              .replace(/^[=+@-]/, "'$&")
              .replaceAll('"', '""') +
            '"',
        )
        .join(','),
    ),
  ].join('\r\n');
}
const aliases: Record<string, string> = {
  street_address: 'street',
  address: 'street',
  city: 'suburb',
  postal_code: 'postcode',
  zip: 'postcode',
  property_type: 'type',
  role: 'relationship',
  occupancy_status: 'occupancy',
  beds: 'bedrooms',
  bed: 'bedrooms',
  bath: 'bathrooms',
  baths: 'bathrooms',
  en_suites: 'ensuites',
  toilets: 'separate_toilets',
  parking: 'car_spaces',
  cars: 'car_spaces',
  car: 'car_spaces',
};
export function parseCsv(source: string) {
  const rows: string[][] = [];
  let row: string[] = [],
    value = '',
    quoted = false,
    closed = false;
  const csv = source.replace(/^\uFEFF/, '') + '\n';
  for (let i = 0; i < csv.length; i++) {
    const c = csv[i];
    if (quoted) {
      if (c !== '"') value += c;
      else if (csv[i + 1] === '"') {
        value += '"';
        i++;
      } else {
        quoted = false;
        closed = true;
      }
    } else if (c === ',' || c === '\n' || c === '\r') {
      row.push(value.trim());
      value = '';
      closed = false;
      if (c !== ',') {
        rows.push(row);
        row = [];
        if (c === '\r' && csv[i + 1] === '\n') i++;
      }
    } else if (closed) throw Error('Invalid CSV');
    else if (c === '"' && !value) quoted = true;
    else value += c;
  }
  if (quoted) throw Error('Unclosed quote');
  const headers = rows.shift()!.map((h) => {
    const name = h.toLowerCase().replace(/[ -]+/g, '_');
    return aliases[name] ?? name;
  });
  if (!['street', 'suburb', 'postcode'].every((k) => headers.includes(k)))
    throw Error('Missing columns');
  return rows.flatMap((cells, i) => {
    if (!cells.some(Boolean)) return [];
    const input = Object.fromEntries(headers.flatMap((h, j) => (cells[j] ? [[h, cells[j]]] : [])));
    if (input.state) input.state = input.state.toUpperCase();
    for (const k of ['type', 'occupancy', 'furnishing'] as const)
      if (input[k])
        input[k] =
          choices[k].find(
            (v) => v.toLowerCase() === input[k].toLowerCase().replace(/[ -]/g, '_'),
          ) ?? input[k];
    return [{ line: i + 2, result: property.safeParse(input) }];
  });
}
export const catalogue = {
  'follow-up-routine-inspection': {
    label: 'Follow-Up Routine Inspection',
    duration: '45 min',
    area: 'residential',
  },
  'property-inventory-report': {
    label: 'Property Inventory Report',
    duration: '90 min',
    area: 'residential',
  },
  'vacant-property-check': {
    label: 'Vacant Property Check',
    duration: '45 min',
    area: 'residential',
  },
  'maintenance-inspection': {
    label: 'Maintenance Inspection',
    duration: '60 min',
    area: 'maintenance',
  },
  'open-home': { label: 'Open Home Viewing', duration: '15 min', area: 'leasing' },
  'video-walkthrough-property': { label: 'Video Walkthrough', duration: '90 min', area: 'leasing' },
  'tenant-move-in-handover': { label: 'Move-In & Handover', duration: '60 min', area: 'leasing' },
  'key-audit-register-update': {
    label: 'Key Audit & Register',
    duration: '60 min',
    area: 'residential',
  },
} as const;
export const services = Object.keys(catalogue) as [
  keyof typeof catalogue,
  ...(keyof typeof catalogue)[],
];
export const plans = ['individual', 'callback_requested', 'later'] as const;
export type Draft = {
  contact?: z.infer<ReturnType<typeof details>>;
  properties: Property[];
  plan?: (typeof plans)[number];
  interests: (keyof typeof catalogue)[];
};

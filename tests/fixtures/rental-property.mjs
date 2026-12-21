import { readFileSync } from 'node:fs';

// Isolated Miniflare fixture only. No deployment migration or remote database target.
export async function seedRentalProperty(mf, stamp) {
  const db = await mf.getD1Database('DB');
  const run = (sql, ...args) =>
    db
      .prepare(sql)
      .bind(...args)
      .run();
  const photo = readFileSync(new URL('./rental-courtyard.webp', import.meta.url));
  await (await mf.getR2Bucket('DOCUMENTS')).put('synthetic/managed-photo', photo);
  await run(
    "INSERT INTO users(id,email,active,verified_at,created_at) VALUES('usr_rental_synthetic_admin','admin@example.invalid',1,?,?)",
    stamp,
    stamp,
  );
  await run(
    "INSERT INTO staff_profiles(user_id,role,active) VALUES('usr_rental_synthetic_admin','administrator',1)",
  );
  await run(
    "INSERT INTO clients(id,name,client_type,status,created_at) VALUES('cli_managed_synthetic','Synthetic owner','landlord','active',?)",
    stamp,
  );
  await run(
    "INSERT INTO properties(id,address,suburb,state,postcode,address_key,sector,created_at) VALUES('prop_managed_synthetic','Private unit 9, 1 Fictional Avenue','Perth','WA','6000','managed-synthetic','residential',?)",
    stamp,
  );
  await run(
    "INSERT INTO client_property_links(id,client_id,property_id,role,starts_at) VALUES('link_managed_synthetic','cli_managed_synthetic','prop_managed_synthetic','landlord',?)",
    stamp,
  );
  await run(
    "INSERT INTO leasing_listings(id,property_id,instructed_by_client_id,kind,slug,title,description,display_address,suburb,postcode,agent_name,agent_role,created_by,status,application_mode,application_authority_reference,created_at,updated_at) VALUES('lst_managed_synthetic','prop_managed_synthetic','cli_managed_synthetic','residential','managed-synthetic','Courtyard House · Demo property','Fictional property used only for an isolated application test.','1 Fictional Avenue','Perth','6000','Private Synthetic Landlord','landlord','usr_rental_synthetic_admin','published','proinspect','SYNTHETIC-OWNER-INSTRUCTION',?,?)",
    stamp,
    stamp,
  );
  await run(
    "INSERT INTO leasing_photos(id,listing_id,object_key,content_type,size,alt_text,created_at) VALUES('photo_managed_synthetic','lst_managed_synthetic','synthetic/managed-photo','image/webp',?,'Demo courtyard illustration',?)",
    photo.length,
    stamp,
  );
  const available = new Date(Date.parse(stamp) + 14 * 86400000).toISOString().slice(0, 10);
  await run(
    "UPDATE leasing_listings SET price_cents=65000,price_period='week',bedrooms=3,bathrooms=2,parking=1,available_from=?,published_at=? WHERE id='lst_managed_synthetic'",
    available,
    stamp,
  );
}

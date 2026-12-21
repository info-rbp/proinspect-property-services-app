-- Forward-only PostgreSQL translation of 0066_residential_property_profiles.sql.

-- Source SHA-256: c4eecb16447b93632f5bba12947f1179a58b892f50dd636b060446f005512e48

CREATE TABLE residential_property_profiles (
  property_id TEXT PRIMARY KEY,
  bedrooms BIGINT NOT NULL CHECK(bedrooms BETWEEN 0 AND 40),
  bathrooms BIGINT NOT NULL CHECK(bathrooms BETWEEN 0 AND 40),
  ensuites BIGINT NOT NULL CHECK(ensuites BETWEEN 0 AND bathrooms),
  separate_toilets BIGINT NOT NULL CHECK(separate_toilets BETWEEN 0 AND 40),
  car_spaces BIGINT NOT NULL CHECK(car_spaces BETWEEN 0 AND 40),
  furnishing TEXT NOT NULL CHECK(furnishing IN('unfurnished','part_furnished','furnished','unknown')),
  notes_envelope TEXT,
  version BIGINT NOT NULL DEFAULT 1 CHECK(version>0),
  updated_by TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE residential_property_tenancy_snapshots (
  id TEXT PRIMARY KEY,
  property_id TEXT NOT NULL,
  occupancy_status TEXT NOT NULL CHECK(occupancy_status IN('tenanted','upcoming','vacant','unknown')),
  lease_type TEXT CHECK(lease_type IN('fixed','periodic','unknown')),
  starts_on TEXT,
  ends_on TEXT,
  tenants_envelope TEXT,
  tenant_count BIGINT NOT NULL DEFAULT 0 CHECK(tenant_count BETWEEN 0 AND 10),
  fingerprint TEXT NOT NULL,
  is_current BIGINT NOT NULL DEFAULT 1 CHECK(is_current IN(0,1)),
  recorded_by TEXT NOT NULL,
  recorded_at TEXT NOT NULL,
  CHECK(ends_on IS NULL OR starts_on IS NULL OR ends_on>starts_on),
  CHECK(occupancy_status IN('tenanted','upcoming') OR
       (lease_type IS NULL AND starts_on IS NULL AND ends_on IS NULL AND tenant_count=0 AND tenants_envelope IS NULL))
);

CREATE UNIQUE INDEX residential_tenancy_one_current
 ON residential_property_tenancy_snapshots(property_id) WHERE is_current=1;

CREATE INDEX residential_tenancy_property_history
 ON residential_property_tenancy_snapshots(property_id,recorded_at DESC);

ALTER TABLE residential_property_profiles ADD FOREIGN KEY (updated_by) REFERENCES users (id) ON UPDATE NO ACTION ON DELETE NO ACTION;

ALTER TABLE residential_property_profiles ADD FOREIGN KEY (property_id) REFERENCES properties (id) ON UPDATE NO ACTION ON DELETE CASCADE;

ALTER TABLE residential_property_tenancy_snapshots ADD FOREIGN KEY (recorded_by) REFERENCES users (id) ON UPDATE NO ACTION ON DELETE NO ACTION;

ALTER TABLE residential_property_tenancy_snapshots ADD FOREIGN KEY (property_id) REFERENCES properties (id) ON UPDATE NO ACTION ON DELETE CASCADE;

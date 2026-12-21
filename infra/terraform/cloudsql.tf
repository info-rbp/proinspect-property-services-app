# Private networking for Cloud SQL PostgreSQL 17 (required by org policy sql.restrictPublicIp)
resource "google_compute_network" "postgres" {
  name                    = "${local.name_prefix}-private-sql"
  auto_create_subnetworks = false
}

resource "google_compute_subnetwork" "postgres" {
  name                     = "${local.name_prefix}-run-sql"
  region                   = var.region
  ip_cidr_range            = "10.39.0.0/26"
  private_ip_google_access = true
  network                  = google_compute_network.postgres.id
}

resource "google_compute_global_address" "database_range" {
  name          = "${local.name_prefix}-sql-range"
  purpose       = "VPC_PEERING"
  address_type  = "INTERNAL"
  prefix_length = 24
  network       = google_compute_network.postgres.id
}

resource "google_service_networking_connection" "postgres" {
  network                 = google_compute_network.postgres.id
  service                 = "servicenetworking.googleapis.com"
  reserved_peering_ranges = [google_compute_global_address.database_range.name]
}

resource "google_sql_database_instance" "postgres" {
  name                = "${local.name_prefix}-pg17"
  database_version    = "POSTGRES_17"
  region              = var.region
  deletion_protection = var.environment == "production"

  settings {
    tier              = var.db_tier
    edition           = var.environment == "production" ? "ENTERPRISE_PLUS" : "ENTERPRISE"
    availability_type = var.environment == "production" ? "REGIONAL" : "ZONAL"
    disk_autoresize   = true
    disk_size         = 20
    disk_type         = "PD_SSD"

    backup_configuration {
      enabled                        = true
      point_in_time_recovery_enabled = true
      start_time                     = "17:00"
      backup_retention_settings {
        retained_backups = 14
      }
    }

    ip_configuration {
      ipv4_enabled    = false
      private_network = google_compute_network.postgres.id
      ssl_mode        = "ENCRYPTED_ONLY"
    }

    insights_config {
      query_insights_enabled = true
    }
  }

  depends_on = [
    google_project_service.enabled,
    google_service_networking_connection.postgres,
  ]
}

resource "google_sql_database" "app" {
  name     = "proinspect"
  instance = google_sql_database_instance.postgres.name
}

resource "google_sql_user" "app_iam" {
  name     = trimsuffix(google_service_account.run.email, ".gserviceaccount.com")
  instance = google_sql_database_instance.postgres.name
  type     = "CLOUD_IAM_SERVICE_ACCOUNT"
}

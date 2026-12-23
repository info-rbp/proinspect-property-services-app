# Private networking for Cloud SQL PostgreSQL 17 (required by org policy sql.restrictPublicIp)
# Cloud SQL instances are only provisioned when sql_environments is non-empty.
locals {
  sql_network_count = length(var.sql_environments) == 0 ? 0 : 1
}

resource "google_compute_network" "postgres" {
  count                   = local.sql_network_count
  name                    = "${local.name_prefix}-private-sql"
  auto_create_subnetworks = false
}

resource "google_compute_subnetwork" "postgres" {
  count                    = local.sql_network_count
  name                     = "${local.name_prefix}-run-sql"
  region                   = var.region
  ip_cidr_range            = "10.39.0.0/26"
  private_ip_google_access = true
  network                  = google_compute_network.postgres[0].id
}

resource "google_compute_global_address" "database_range" {
  count         = local.sql_network_count
  name          = "${local.name_prefix}-sql-range"
  purpose       = "VPC_PEERING"
  address_type  = "INTERNAL"
  prefix_length = 24
  network       = google_compute_network.postgres[0].id
}

resource "google_service_networking_connection" "postgres" {
  count                   = local.sql_network_count
  network                 = google_compute_network.postgres[0].id
  service                 = "servicenetworking.googleapis.com"
  reserved_peering_ranges = [google_compute_global_address.database_range[0].name]
}

resource "google_sql_database_instance" "postgres" {
  for_each            = var.sql_environments
  name                = "${local.name_prefix}-${each.key}-pg17"
  database_version    = "POSTGRES_17"
  region              = var.region
  deletion_protection = true

  settings {
    tier              = var.db_tier
    edition           = var.environment == "production" ? "ENTERPRISE_PLUS" : "ENTERPRISE"
    availability_type = var.environment == "production" ? "REGIONAL" : "ZONAL"
    disk_autoresize   = true
    disk_size         = 20
    disk_type         = "PD_SSD"

    backup_configuration {
      enabled                        = true
      point_in_time_recovery_enabled = var.environment == "production"
      start_time                     = "17:00"
      backup_retention_settings {
        retained_backups = var.environment == "production" ? 35 : 14
      }
    }

    ip_configuration {
      ipv4_enabled    = false
      private_network = google_compute_network.postgres[0].id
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

  lifecycle {
    prevent_destroy = true
    precondition {
      condition     = var.sql_allowance_aud >= 19.53 * length(var.sql_environments) && var.migration_image != null
      error_message = "A tested migration image and reviewed allowance covering each Cloud SQL instance are required."
    }
    ignore_changes = [settings[0].disk_size]
  }
}

resource "google_sql_database" "app" {
  for_each = var.sql_environments
  name     = "proinspect"
  instance = google_sql_database_instance.postgres[each.key].name
}

resource "google_sql_user" "app_iam" {
  for_each = var.sql_environments
  name     = trimsuffix(google_service_account.run.email, ".gserviceaccount.com")
  instance = google_sql_database_instance.postgres[each.key].name
  type     = "CLOUD_IAM_SERVICE_ACCOUNT"
}

# Cloud SQL migration service accounts and IAM grants per enabled environment
resource "google_service_account" "migrate" {
  for_each   = var.sql_environments
  account_id = "${local.name_prefix}-${each.key}-migrate"
}

locals {
  sql_identities = { for pair in setproduct(var.sql_environments, ["runtime", "migrate"]) :
  "${pair[0]}-${pair[1]}" => { stage = pair[0], kind = pair[1], email = pair[1] == "runtime" ? google_service_account.run.email : google_service_account.migrate[pair[0]].email } }
  sql_grants = { for pair in setproduct(keys(local.sql_identities), ["cloudsql.client", "cloudsql.instanceUser"]) :
  "${pair[0]}-${pair[1]}" => merge(local.sql_identities[pair[0]], { role = pair[1] }) }
}

resource "google_project_iam_member" "sql_login" {
  for_each = local.sql_grants
  project  = var.project_id
  role     = "roles/${each.value.role}"
  member   = "serviceAccount:${each.value.email}"
  condition {
    title      = "own-migration-${each.value.stage}-sql"
    expression = "resource.name == 'projects/${var.project_id}/instances/${google_sql_database_instance.postgres[each.value.stage].name}'"
  }
}

resource "google_sql_user" "login" {
  for_each       = local.sql_identities
  instance       = google_sql_database_instance.postgres[each.value.stage].name
  type           = "CLOUD_IAM_SERVICE_ACCOUNT"
  name           = trimsuffix(each.value.email, ".gserviceaccount.com")
}

# Cloud SQL migration job per enabled environment
resource "google_cloud_run_v2_job" "migrate" {
  for_each            = var.sql_environments
  name                = "${local.name_prefix}-${each.key}-schema"
  location            = var.region
  deletion_protection = true
  depends_on          = [google_sql_user.login, google_project_iam_member.sql_login]
  template {
    task_count  = 1
    parallelism = 1
    template {
      service_account = google_service_account.migrate[each.key].email
      timeout         = "300s"
      max_retries     = 0
      vpc_access {
        egress = "PRIVATE_RANGES_ONLY"
        network_interfaces {
          network    = google_compute_network.postgres[0].name
          subnetwork = google_compute_subnetwork.postgres[0].name
        }
      }
      containers {
        image   = var.migration_image
        command = ["node", "apps/platform/node/google/migrate-job.mjs"]
        env {
          name  = "FOUNDATION_ENV"
          value = each.key
        }
        resources { limits = { cpu = "1", memory = "512Mi" } }
      }
    }
  }
}

# Cloud SQL disk monitoring per enabled environment
resource "google_monitoring_alert_policy" "cloudsql_disk" {
  for_each     = var.sql_environments
  display_name = "${local.name_prefix} ${each.key} PostgreSQL disk exceeds 80 percent"
  combiner     = "OR"

  conditions {
    display_name = "Disk utilization"
    condition_threshold {
      filter          = "resource.type = \"cloudsql_database\" AND metric.type = \"cloudsql.googleapis.com/database/disk/utilization\" AND resource.label.database_id = \"${var.project_id}:${google_sql_database_instance.postgres[each.key].name}\""
      comparison      = "COMPARISON_GT"
      threshold_value = 0.8
      duration        = "300s"
      aggregations {
        alignment_period   = "60s"
        per_series_aligner = "ALIGN_MAX"
      }
    }
  }
}

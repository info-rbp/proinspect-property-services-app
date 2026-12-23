# Private document scanner infrastructure
# Provisioned only when scanner_image is supplied (production or approved staging).
variable "scanner_enabled" {
  description = "Whether to deploy the private document scanner service."
  type        = bool
  default     = false
}

variable "scanner_image" {
  description = "Container image URI for the private document scanner."
  type        = string
  default     = null
  validation {
    condition     = var.scanner_image == null || can(regex("^australia-southeast1-docker.pkg.dev/.+/platform@sha256:[a-f0-9]{64}$", var.scanner_image))
    error_message = "Supply an immutable Artifact Registry image digest."
  }
}

# Quarantine bucket for files awaiting security scanning
resource "google_storage_bucket" "quarantine" {
  count             = var.scanner_enabled ? 1 : 0
  name              = "${var.project_id}-${local.name_prefix}-quarantine"
  location          = var.region
  uniform_bucket_level_access = true
  public_access_prevention    = "enforced"

  versioning {
    enabled = true
  }

  lifecycle_rule {
    action {
      type = "Delete"
    }
    condition {
      age = 30
    }
  }

  depends_on = [google_project_service.enabled]
}

# Scanner service account
resource "google_service_account" "scanner" {
  count             = var.scanner_enabled ? 1 : 0
  account_id        = "${local.name_prefix}-scanner"
  display_name      = "ProInspect private document scanner (${var.environment})"
  depends_on        = [google_project_service.enabled]
}

# Scanner Cloud Run service
resource "google_cloud_run_v2_service" "scanner" {
  count             = var.scanner_enabled ? 1 : 0
  name              = "${local.name_prefix}-scanner"
  location          = var.region
  ingress           = "INGRESS_TRAFFIC_INTERNAL_ONLY"
  deletion_protection = var.environment == "production"

  template {
    service_account = google_service_account.scanner[0].email

    scaling {
      min_instance_count = 0
      max_instance_count = 5
    }

    containers {
      image = var.scanner_image

      resources {
        limits = {
          cpu    = "1"
          memory = "512Mi"
        }
      }

      env {
        name  = "APP_ENV"
        value = var.environment
      }
      env {
        name  = "GCP_PROJECT_ID"
        value = var.project_id
      }

      startup_probe {
        http_get {
          path = "/health"
        }
        initial_delay_seconds = 3
        period_seconds        = 5
        failure_threshold     = 6
      }

      liveness_probe {
        http_get {
          path = "/health"
        }
        period_seconds = 30
      }
    }
  }

  depends_on = [google_project_service.enabled]
}

# Scanner IAM: allow Cloud Run runtime to invoke scanner
resource "google_cloud_run_v2_service_iam_member" "scanner_invoker" {
  count   = var.scanner_enabled ? 1 : 0
  location = google_cloud_run_v2_service.scanner[0].location
  name     = google_cloud_run_v2_service.scanner[0].name
  role     = "roles/run.invoker"
  member   = "serviceAccount:${google_service_account.run.email}"
  depends_on = [google_project_service.enabled]
}

# Scanner IAM: allow scanner to read from quarantine bucket
resource "google_storage_bucket_iam_member" "quarantine_scanner" {
  count   = var.scanner_enabled ? 1 : 0
  bucket  = google_storage_bucket.quarantine[0].name
  role    = "roles/storage.objectAdmin"
  member  = "serviceAccount:${google_service_account.scanner[0].email}"
  depends_on = [google_project_service.enabled]
}

# Scanner IAM: allow runtime to write to quarantine bucket
resource "google_storage_bucket_iam_member" "quarantine_runtime" {
  count   = var.scanner_enabled ? 1 : 0
  bucket  = google_storage_bucket.quarantine[0].name
  role    = "roles/storage.objectAdmin"
  member  = "serviceAccount:${google_service_account.run.email}"
  depends_on = [google_project_service.enabled]
}

# Scanner monitoring
resource "google_monitoring_alert_policy" "scanner_errors" {
  count   = var.scanner_enabled ? 1 : 0
  display_name = "${local.name_prefix} document scanner errors"
  combiner     = "OR"

  conditions {
    display_name = "Scanner 5xx error rate"
    condition_threshold {
      filter          = "resource.type=\"cloud_run_revision\" AND metric.type=\"run.googleapis.com/request_count\" AND metric.label.response_code_class=\"5xx\" AND resource.label.service_name=\"${google_cloud_run_v2_service.scanner[0].name}\""
      duration        = "300s"
      comparison      = "COMPARISON_GT"
      threshold_value = 5
      aggregations {
        alignment_period   = "60s"
        per_series_aligner = "ALIGN_SUM"
      }
    }
  }

  depends_on = [google_project_service.enabled]
}

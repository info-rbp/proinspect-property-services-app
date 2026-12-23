locals {
  cloudsql_connection_name = length(var.sql_environments) > 0 ? google_sql_database_instance.postgres[var.sql_environments[0]].connection_name : ""
  sql_enabled              = length(var.sql_environments) > 0
}

resource "google_cloud_run_v2_service" "platform" {
  name     = local.name_prefix
  location = var.region
  ingress  = "INGRESS_TRAFFIC_ALL"

  template {
    service_account = google_service_account.run.email

    scaling {
      min_instance_count = var.min_instances
      max_instance_count = var.environment == "production" ? 20 : var.max_instances
    }

    dynamic "volumes" {
      for_each = local.sql_enabled ? [1] : []
      content {
        name = "cloudsql"
        cloud_sql_instance {
          instances = [local.cloudsql_connection_name]
        }
      }
    }

    containers {
      image = var.image_uri

      resources {
        limits = {
          cpu    = "1"
          memory = "512Mi"
        }
      }

      dynamic "volume_mounts" {
        for_each = local.sql_enabled ? [1] : []
        content {
          name       = "cloudsql"
          mount_path = "/cloudsql"
        }
      }

      startup_probe {
        http_get {
          path = "/healthz"
        }
        initial_delay_seconds = 15
        period_seconds        = 10
        failure_threshold     = 12
        timeout_seconds       = 4
      }

      liveness_probe {
        http_get {
          path = "/healthz"
        }
        period_seconds = 30
        timeout_seconds = 4
      }

      env {
        name  = "APP_ENV"
        value = var.environment
      }
      env {
        name  = "APP_ORIGIN"
        value = var.app_origin
      }
      env {
        name  = "GCP_PROJECT_ID"
        value = var.project_id
      }
      env {
        name  = "CLOUD_SQL_CONNECTION_NAME"
        value = local.cloudsql_connection_name
      }
      env {
        name  = "GCS_DOCUMENTS_BUCKET"
        value = google_storage_bucket.documents.name
      }
      env {
        name  = "GCS_RESTRICTED_BUCKET"
        value = google_storage_bucket.restricted_documents.name
      }
      env {
        name  = "CLOUD_TASKS_QUEUE"
        value = google_cloud_tasks_queue.events.name
      }
      env {
        name  = "RECAPTCHA_ENTERPRISE_SITE_KEY"
        value = var.recaptcha_enterprise_site_key
      }
      env {
        name  = "SECRET_MANAGER_ENABLED"
        value = "true"
      }
      env {
        name  = "GCP_ADAPTERS_ENABLED"
        value = "true"
      }
      env {
        name  = "GCP_SQL_ENABLED"
        value = local.sql_enabled ? "true" : "false"
      }

      dynamic "env" {
        for_each = toset([
          "DATA_ENCRYPTION_KEY",
          "DATABASE_URL",
          "ENQUIRY_GATEWAY_SECRET",
          "INTERNAL_TASK_SECRET",
          "STRIPE_SECRET_KEY",
          "STRIPE_WEBHOOK_SECRET",
          "RESEND_API_KEY",
          "RECAPTCHA_ENTERPRISE_API_KEY",
          "REPORT_TOOL_SECRET",
        ])
        content {
          name = env.value
          value_source {
            secret_key_ref {
              secret  = google_secret_manager_secret.runtime[env.value].secret_id
              version = "latest"
            }
          }
        }
      }
    }
  }

  depends_on = [
    google_project_service.enabled,
    google_secret_manager_secret_iam_member.run_accessor,
  ]
}

resource "google_cloud_run_v2_service_iam_member" "scheduler_invoker" {
  location = google_cloud_run_v2_service.platform.location
  name     = google_cloud_run_v2_service.platform.name
  role     = "roles/run.invoker"
  member   = "serviceAccount:${google_service_account.scheduler.email}"
}

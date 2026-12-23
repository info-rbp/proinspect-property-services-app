resource "google_monitoring_uptime_check_config" "health" {
  count             = var.uptime_check_enabled ? 1 : 0
  display_name      = "${local.name_prefix}-healthz"
  timeout           = "10s"
  period            = "300s"

  http_check {
    path         = "/healthz"
    port         = 443
    use_ssl      = true
    validate_ssl = true
  }

  monitored_resource {
    type = "uptime_url"
    labels = {
      project_id = var.project_id
      host       = replace(replace(var.app_origin, "https://", ""), "/", "")
    }
  }

  depends_on = [google_project_service.enabled]
}

# Uptime check alert
resource "google_monitoring_alert_policy" "uptime_check_failed" {
  count             = var.uptime_check_enabled ? 1 : 0
  display_name      = "${local.name_prefix} uptime check failed"
  combiner          = "OR"

  conditions {
    display_name = "Health check failing"
    condition_threshold {
      filter          = "metric.type=\"monitoring.googleapis.com/uptime_check/passed\" AND resource.labels.host=\"${replace(replace(var.app_origin, "https://", ""), "/", "")}\""
      duration        = "300s"
      comparison      = "COMPARISON_LT"
      threshold_value = 1
      aggregations {
        alignment_period   = "60s"
        per_series_aligner = "ALIGN_MIN"
      }
    }
  }

  depends_on = [google_project_service.enabled]
}

resource "google_monitoring_alert_policy" "cloud_run_5xx" {
  display_name = "${local.name_prefix} Cloud Run 5xx rate"
  combiner     = "OR"

  conditions {
    display_name = "5xx responses > 5 per 5m"
    condition_threshold {
      filter          = "resource.type=\"cloud_run_revision\" AND resource.labels.service_name=\"${google_cloud_run_v2_service.platform.name}\" AND metric.type=\"run.googleapis.com/request_count\" AND metric.labels.response_code_class=\"5xx\""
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

locals {
  cloudsql_cpu_filter = length(var.sql_environments) > 0 ? "resource.type=\"cloudsql_database\" AND resource.labels.database_id=\"${var.project_id}:${google_sql_database_instance.postgres[var.sql_environments[0]].name}\" AND metric.type=\"cloudsql.googleapis.com/database/cpu/utilization\"" : ""
}

resource "google_monitoring_alert_policy" "cloudsql_cpu" {
  count             = length(var.sql_environments) > 0 ? 1 : 0
  display_name      = "${local.name_prefix} Cloud SQL CPU high"
  combiner          = "OR"

  conditions {
    display_name = "PostgreSQL CPU > 80%"
    condition_threshold {
      filter          = local.cloudsql_cpu_filter
      duration        = "300s"
      comparison      = "COMPARISON_GT"
      threshold_value = 0.8
      aggregations {
        alignment_period   = "60s"
        per_series_aligner = "ALIGN_MEAN"
      }
    }
  }

  depends_on = [google_project_service.enabled]
}

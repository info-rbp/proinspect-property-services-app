resource "google_cloud_tasks_queue" "events" {
  name     = "${local.name_prefix}-events"
  location = var.region

  rate_limits {
    max_dispatches_per_second = 10
    max_concurrent_dispatches = 5
  }

  retry_config {
    max_attempts  = 6
    min_backoff   = "10s"
    max_backoff   = "600s"
    max_doublings = 4
  }

  depends_on = [google_project_service.enabled]
}

locals {
  cron_jobs = {
    open-home-reports     = "0 1 * * *"
    reminders-and-notices = "*/15 * * * *"
    retention             = "0 3 * * *"
    rental-scans          = "*/5 * * * *"
    rental-handoffs       = "*/5 * * * *"
    wa-reminders          = "0 * * * *"
    bond-alerts           = "0 2 * * *"
    integrations          = "*/10 * * * *"
    calendar-sync         = "*/10 * * * *"
  }
}

resource "google_cloud_scheduler_job" "jobs" {
  for_each  = local.cron_jobs
  name      = "${local.name_prefix}-${each.key}"
  region    = var.region
  schedule  = each.value
  time_zone = "Australia/Perth"

  http_target {
    http_method = "POST"
    uri         = "${google_cloud_run_v2_service.platform.uri}/internal/cron/${each.key}"
    oidc_token {
      service_account_email = google_service_account.scheduler.email
      audience              = google_cloud_run_v2_service.platform.uri
    }
  }

  depends_on = [google_project_service.enabled]
}

resource "google_service_account" "run" {
  account_id   = "${local.name_prefix}-run"
  display_name = "ProInspect Cloud Run runtime (${var.environment})"
}

resource "google_service_account" "scheduler" {
  account_id   = "${local.name_prefix}-sched"
  display_name = "ProInspect Cloud Scheduler & Tasks invoker (${var.environment})"
}

locals {
  secret_names = [
    "DATA_ENCRYPTION_KEY",
    "DATABASE_URL",
    "ENQUIRY_GATEWAY_SECRET",
    "INTERNAL_TASK_SECRET",
    "STRIPE_SECRET_KEY",
    "STRIPE_WEBHOOK_SECRET",
    "RESEND_API_KEY",
    "RECAPTCHA_ENTERPRISE_API_KEY",
    "REPORT_TOOL_SECRET",
  ]
}

resource "google_secret_manager_secret" "runtime" {
  for_each  = toset(local.secret_names)
  secret_id = each.value

  replication {
    auto {}
  }

  depends_on = [google_project_service.enabled]
}

resource "google_secret_manager_secret_iam_member" "run_accessor" {
  for_each  = google_secret_manager_secret.runtime
  secret_id = each.value.id
  role      = "roles/secretmanager.secretAccessor"
  member    = "serviceAccount:${google_service_account.run.email}"
}

resource "google_project_iam_member" "run_sql_client" {
  project = var.project_id
  role    = "roles/cloudsql.client"
  member  = "serviceAccount:${google_service_account.run.email}"
}

resource "google_project_iam_member" "run_tasks_enqueuer" {
  project = var.project_id
  role    = "roles/cloudtasks.enqueuer"
  member  = "serviceAccount:${google_service_account.run.email}"
}

resource "google_project_iam_member" "run_log_writer" {
  project = var.project_id
  role    = "roles/logging.logWriter"
  member  = "serviceAccount:${google_service_account.run.email}"
}

resource "google_storage_bucket_iam_member" "documents_rw" {
  bucket = google_storage_bucket.documents.name
  role   = "roles/storage.objectAdmin"
  member = "serviceAccount:${google_service_account.run.email}"
}

resource "google_storage_bucket_iam_member" "restricted_rw" {
  bucket = google_storage_bucket.restricted_documents.name
  role   = "roles/storage.objectAdmin"
  member = "serviceAccount:${google_service_account.run.email}"
}

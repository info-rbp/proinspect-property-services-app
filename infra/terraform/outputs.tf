output "cloud_run_url" {
  description = "HTTPS URL for the deployed Cloud Run service"
  value       = google_cloud_run_v2_service.platform.uri
}

output "cloud_sql_connection_name" {
  description = "Cloud SQL PostgreSQL 17 instance connection name"
  value       = length(var.sql_environments) > 0 ? google_sql_database_instance.postgres[var.sql_environments[0]].connection_name : ""
}

output "documents_bucket" {
  description = "Private Cloud Storage bucket for operational documents"
  value       = google_storage_bucket.documents.name
}

output "restricted_bucket" {
  description = "Private Cloud Storage bucket for restricted documents"
  value       = google_storage_bucket.restricted_documents.name
}

output "artifact_registry_repo" {
  description = "Artifact Registry Docker repository path"
  value       = "${var.region}-docker.pkg.dev/${var.project_id}/${google_artifact_registry_repository.images.repository_id}"
}

output "cloud_tasks_queue" {
  description = "Cloud Tasks queue for background event processing"
  value       = google_cloud_tasks_queue.events.name
}

output "quarantine_bucket" {
  description = "Cloud Storage bucket for files awaiting security scanning"
  value       = var.scanner_enabled ? google_storage_bucket.quarantine[0].name : ""
}

output "scanner_url" {
  description = "HTTPS URL for the private document scanner service"
  value       = var.scanner_enabled ? google_cloud_run_v2_service.scanner[0].uri : ""
}

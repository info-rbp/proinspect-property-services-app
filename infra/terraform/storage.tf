resource "google_storage_bucket" "documents" {
  name                        = "${var.project_id}-${local.name_prefix}-documents"
  location                    = var.region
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
      num_newer_versions = 10
    }
  }

  depends_on = [google_project_service.enabled]
}

resource "google_storage_bucket" "restricted_documents" {
  name                        = "${var.project_id}-${local.name_prefix}-restricted"
  location                    = var.region
  uniform_bucket_level_access = true
  public_access_prevention    = "enforced"

  versioning {
    enabled = true
  }

  depends_on = [google_project_service.enabled]
}

resource "google_artifact_registry_repository" "images" {
  location      = var.region
  repository_id = "proinspect"
  format        = "DOCKER"
  description   = "ProInspect container images"

  depends_on = [google_project_service.enabled]
}

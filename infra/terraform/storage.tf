variable "storage_class" {
  description = "Default storage class for document buckets."
  type        = string
  default     = "STANDARD"
}

variable "public_assets_enabled" {
  description = "Whether to provision a public assets bucket for website images and public documents."
  type        = bool
  default     = false
}

resource "google_storage_bucket" "documents" {
  name                        = "${var.project_id}-${local.name_prefix}-documents"
  location                    = var.region
  uniform_bucket_level_access = true
  public_access_prevention    = "enforced"
  storage_class               = var.storage_class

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
  storage_class               = var.storage_class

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

# Public assets bucket for website images and publicly accessible documents
resource "google_storage_bucket" "public_assets" {
  count             = var.public_assets_enabled ? 1 : 0
  name              = "${var.project_id}-${local.name_prefix}-public-assets"
  location          = var.region
  uniform_bucket_level_access = true
  # Public assets are intentionally not public_access_prevention = "enforced"
  # so they can be served via CDN. Access is controlled at the object level.
  storage_class   = var.storage_class

  versioning {
    enabled = true
  }

  lifecycle_rule {
    action {
      type = "Delete"
    }
    condition {
      num_newer_versions = 5
    }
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

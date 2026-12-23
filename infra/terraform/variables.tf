variable "project_id" {
  description = "Google Cloud project ID"
  type        = string
}

variable "region" {
  description = "Primary Australian GCP region for ProInspect"
  type        = string
  default     = "australia-southeast1"
}

variable "environment" {
  description = "Deployment environment (development, staging or production)"
  type        = string
  default     = "staging"
  validation {
    condition     = contains(["development","staging","production"], var.environment)
    error_message = "Environment must be development, staging or production."
  }
}

variable "image_uri" {
  description = "Container image URI in Artifact Registry"
  type        = string
}

variable "app_origin" {
  description = "Public HTTPS origin for the platform"
  type        = string
}

variable "db_tier" {
  description = "Cloud SQL PostgreSQL 17 machine tier"
  type        = string
  default     = "db-f1-micro"
}

variable "min_instances" {
  description = "Minimum Cloud Run instances"
  type        = number
  default     = 0
}

variable "max_instances" {
  description = "Maximum Cloud Run instances"
  type        = number
  default     = 5
}

variable "recaptcha_enterprise_site_key" {
  description = "Google Cloud reCAPTCHA Enterprise public site key"
  type        = string
  default     = ""
}

variable "uptime_check_enabled" {
  description = "Whether to create uptime check monitoring (true for production/public services)."
  type        = bool
  default     = false
}

variable "sql_environments" {
  description = "Environments approved for a billable private Cloud SQL instance."
  type        = set(string)
  default     = []
  validation {
    condition     = length(setsubtract(var.sql_environments, ["development", "staging", "production"])) == 0
    error_message = "SQL can only be enabled in development, staging or production."
  }
}

variable "sql_allowance_aud" {
  type        = number
  default     = 0
  description = "Reviewed monthly database allowance, in AUD before tax and traffic."
}

variable "migration_image" {
  type        = string
  default     = null
  description = "Tested application image digest containing the PostgreSQL migration runner."
  validation {
    condition     = var.migration_image == null || can(regex("^australia-southeast1-docker.pkg.dev/proinspect-property-services/proinspect-migration-(development|staging|production)/platform@sha256:[a-f0-9]{64}$", var.migration_image))
    error_message = "Supply an immutable nonproduction image digest."
  }
}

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

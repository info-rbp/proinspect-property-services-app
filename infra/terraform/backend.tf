# Terraform backend configuration
# Uses the same state bucket as the migration foundation for unified state management.
# On first-ever apply, omit this file until the bucket exists, then migrate state.
terraform {
  backend "gcs" {
    bucket = "proinspect-property-services-migration-tfstate"
    prefix = "infrastructure/staging"
  }
}

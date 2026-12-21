provider "aws" {
  region = var.aws_region

  # Every resource is tagged, so the whole deployment is easy to find and to
  # account for in the bill.
  default_tags {
    tags = {
      Project     = var.project
      Environment = var.environment
      ManagedBy   = "terraform"
    }
  }
}

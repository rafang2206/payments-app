variable "aws_region" {
  description = "AWS region for every regional resource."
  type        = string
  default     = "us-east-1"
}

variable "project" {
  description = "Name prefix for every resource."
  type        = string
  default     = "payments-app"
}

variable "environment" {
  description = "Environment name, used in tags and parameter paths."
  type        = string
  default     = "demo"
}

variable "vpc_cidr" {
  description = "Address range of the VPC; split into two public and two private subnets."
  type        = string
  default     = "10.20.0.0/16"
}

# --- Database ---------------------------------------------------------------

variable "db_engine_version" {
  description = "PostgreSQL major version, matching docker-compose.yml."
  type        = string
  default     = "17"
}

variable "db_instance_class" {
  description = "RDS instance class. db.t4g.micro is the smallest Graviton class."
  type        = string
  default     = "db.t4g.micro"
}

variable "db_allocated_storage" {
  description = "Storage in GiB (gp3)."
  type        = number
  default     = 20
}

variable "db_name" {
  description = "Name of the application database."
  type        = string
  default     = "payments"
}

variable "db_username" {
  description = "Master user of the database. The password is generated."
  type        = string
  default     = "payments_admin"
}

variable "db_deletion_protection" {
  description = "Blocks `terraform destroy` on the database. Off for a short-lived demo."
  type        = bool
  default     = false
}

# --- API ----------------------------------------------------------------------

variable "api_image_tag" {
  description = "Tag of the backend image in ECR. scripts/push-api-image.sh sets it in api-image.auto.tfvars."
  type        = string
  default     = null

  validation {
    condition     = var.api_image_tag == null || can(regex("^[A-Za-z0-9_.-]{1,128}$", var.api_image_tag))
    error_message = "The image tag may only contain letters, digits, '.', '_' and '-'."
  }
}

variable "api_cpu" {
  description = "CPU units of an API task (256 = 0.25 vCPU)."
  type        = number
  default     = 256
}

variable "api_memory" {
  description = "Memory of an API task, in MiB."
  type        = number
  default     = 512
}

variable "api_desired_count" {
  description = "Number of API tasks. Set to 0 to stop the API without destroying anything."
  type        = number
  default     = 1
}

variable "api_cors_origins" {
  description = "Extra origins allowed to call the API from a browser, besides the deployed frontend (e.g. http://localhost:5173 to try a local frontend)."
  type        = list(string)
  default     = []
}

variable "base_fee_in_cents" {
  description = "Base fee of every purchase, in cents of COP."
  type        = number
  default     = 300000
}

variable "delivery_fee_in_cents" {
  description = "Delivery fee of every purchase, in cents of COP."
  type        = number
  default     = 1000000
}

variable "log_retention_days" {
  description = "Days the API logs are kept in CloudWatch."
  type        = number
  default     = 7
}

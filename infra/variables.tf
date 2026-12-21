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

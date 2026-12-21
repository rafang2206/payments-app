# Settings with secrets live in SSM Parameter Store as SecureString, encrypted
# with the account's AWS-managed key. ECS reads them when a task starts (I5);
# they never go into the repository, the image or the task definition.

locals {
  parameter_prefix = "/${var.project}/${var.environment}"

  # Path of the Amazon RDS certificate bundle inside the backend image
  # (apps/backend/Dockerfile). With `verify-full`, the API checks both the
  # certificate chain and the host name of the database.
  rds_ca_bundle = "/etc/ssl/certs/rds-global-bundle.pem"

  database_url = format(
    "postgresql://%s:%s@%s/%s?sslmode=verify-full&sslrootcert=%s",
    aws_db_instance.main.username,
    random_password.database.result,
    aws_db_instance.main.endpoint,
    aws_db_instance.main.db_name,
    local.rds_ca_bundle,
  )

  # Gateway settings: Terraform only creates the parameters. Their values
  # are set by hand (see infra/README.md), so the sandbox keys never pass
  # through Terraform or its state.
  gateway_parameters = toset([
    "PAYMENT_API_URL",
    "PAYMENT_PUBLIC_KEY",
    "PAYMENT_PRIVATE_KEY",
    "PAYMENT_INTEGRITY_SECRET",
    "PAYMENT_EVENTS_SECRET",
  ])
}

resource "aws_ssm_parameter" "database_url" {
  name        = "${local.parameter_prefix}/DATABASE_URL"
  description = "Connection URL of the API to RDS, over verified TLS"
  type        = "SecureString"
  value       = local.database_url
}

resource "aws_ssm_parameter" "gateway" {
  for_each = local.gateway_parameters

  name        = "${local.parameter_prefix}/${each.key}"
  description = "Payment gateway sandbox setting; set by hand"
  type        = "SecureString"
  value       = "unset"

  lifecycle {
    ignore_changes = [value]
  }
}

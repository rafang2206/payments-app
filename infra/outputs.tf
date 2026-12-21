output "aws_region" {
  description = "Region of the deployment."
  value       = var.aws_region
}

output "vpc_id" {
  description = "VPC of the deployment."
  value       = aws_vpc.main.id
}

output "database_endpoint" {
  description = "Private host and port of PostgreSQL."
  value       = aws_db_instance.main.endpoint
}

output "parameter_prefix" {
  description = "SSM Parameter Store path of the API's secret settings."
  value       = local.parameter_prefix
}

output "gateway_parameter_names" {
  description = "Parameters whose values must be set by hand before the API starts."
  value       = sort([for p in aws_ssm_parameter.gateway : p.name])
}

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

output "api_url" {
  description = "Public HTTPS URL of the API."
  value       = "https://${aws_cloudfront_distribution.api.domain_name}"
}

output "api_docs_url" {
  description = "Public Swagger UI of the API."
  value       = "https://${aws_cloudfront_distribution.api.domain_name}/docs"
}

output "api_webhook_url" {
  description = "URL to set as the events URL in the payment gateway's sandbox dashboard."
  value       = "https://${aws_cloudfront_distribution.api.domain_name}/webhooks/payments"
}

output "api_repository_url" {
  description = "ECR repository of the backend image."
  value       = aws_ecr_repository.api.repository_url
}

output "api_cluster" {
  description = "ECS cluster of the API."
  value       = aws_ecs_cluster.main.name
}

output "api_service" {
  description = "ECS service of the API."
  value       = aws_ecs_service.api.name
}

output "api_task_definition" {
  description = "Current task definition of the API, used for one-off tasks."
  value       = aws_ecs_task_definition.api.arn
}

output "api_subnets" {
  description = "Subnets of the API tasks."
  value       = aws_subnet.public[*].id
}

output "api_security_group" {
  description = "Security group of the API tasks."
  value       = aws_security_group.api.id
}

output "api_log_group" {
  description = "CloudWatch log group of the API."
  value       = aws_cloudwatch_log_group.api.name
}

output "project" {
  description = "Name prefix of every resource."
  value       = var.project
}

output "frontend_url" {
  description = "Public HTTPS URL of the app."
  value       = local.frontend_origin
}

output "frontend_bucket" {
  description = "S3 bucket with the built frontend."
  value       = aws_s3_bucket.frontend.id
}

output "frontend_distribution_id" {
  description = "CloudFront distribution of the frontend, for cache invalidations."
  value       = aws_cloudfront_distribution.frontend.id
}

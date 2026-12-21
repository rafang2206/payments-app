# The API on ECS Fargate (ARM64, like the Macs the image is built on).
#
# Settings without secrets go into the task definition as environment
# variables; the secret ones come from SSM Parameter Store, read by ECS when a
# task starts and never written into the task definition.

locals {
  api_port             = 3000
  api_container        = "api"
  origin_verify_header = "X-Origin-Verify"

  api_image = var.api_image_tag == null ? null : "${aws_ecr_repository.api.repository_url}:${var.api_image_tag}"

  api_environment = {
    NODE_ENV                = "production"
    PORT                    = tostring(local.api_port)
    BASE_FEE_IN_CENTS       = tostring(var.base_fee_in_cents)
    DELIVERY_FEE_IN_CENTS   = tostring(var.delivery_fee_in_cents)
    RESERVATION_TTL_MINUTES = "15"
    PAYMENT_TIMEOUT_MS      = "10000"
    CORS_ORIGINS            = join(",", concat([local.frontend_origin], var.api_cors_origins))
    # CloudFront and the load balancer: the client's IP is the one before
    # them in X-Forwarded-For, which the rate limit counts.
    TRUST_PROXY_HOPS   = "2"
    RATE_LIMIT_ENABLED = "true"
  }

  api_secrets = merge(
    { DATABASE_URL = aws_ssm_parameter.database_url.arn },
    { for name, parameter in aws_ssm_parameter.gateway : name => parameter.arn },
  )
}

resource "aws_ecs_cluster" "main" {
  name = var.project

  setting {
    name  = "containerInsights"
    value = "disabled"
  }
}

resource "aws_cloudwatch_log_group" "api" {
  name              = "/ecs/${var.project}/api"
  retention_in_days = var.log_retention_days
}

# --- Execution role: what ECS itself needs to start a task ---------------------

data "aws_iam_policy_document" "ecs_tasks_assume" {
  statement {
    actions = ["sts:AssumeRole"]

    principals {
      type        = "Service"
      identifiers = ["ecs-tasks.amazonaws.com"]
    }
  }
}

resource "aws_iam_role" "api_execution" {
  name               = "${var.project}-api-execution"
  assume_role_policy = data.aws_iam_policy_document.ecs_tasks_assume.json
}

# Pulling the image from ECR and writing logs to CloudWatch.
resource "aws_iam_role_policy_attachment" "api_execution" {
  role       = aws_iam_role.api_execution.name
  policy_arn = "arn:aws:iam::aws:policy/service-role/AmazonECSTaskExecutionRolePolicy"
}

# Reading this deployment's parameters only. They are encrypted with the
# AWS-managed SSM key, which needs no extra KMS permission.
data "aws_iam_policy_document" "api_secrets" {
  statement {
    actions   = ["ssm:GetParameters"]
    resources = values(local.api_secrets)
  }
}

resource "aws_iam_role_policy" "api_secrets" {
  name   = "read-api-secrets"
  role   = aws_iam_role.api_execution.id
  policy = data.aws_iam_policy_document.api_secrets.json
}

# The app calls no AWS API, so its tasks get no task role.

# --- Task definition and service -------------------------------------------

resource "aws_ecs_task_definition" "api" {
  family                   = "${var.project}-api"
  requires_compatibilities = ["FARGATE"]
  network_mode             = "awsvpc"
  cpu                      = var.api_cpu
  memory                   = var.api_memory
  execution_role_arn       = aws_iam_role.api_execution.arn

  runtime_platform {
    operating_system_family = "LINUX"
    cpu_architecture        = "ARM64"
  }

  container_definitions = jsonencode([{
    name      = local.api_container
    image     = local.api_image
    essential = true

    portMappings = [{ containerPort = local.api_port, protocol = "tcp" }]

    environment = [for name, value in local.api_environment : { name = name, value = value }]
    secrets     = [for name, arn in local.api_secrets : { name = name, valueFrom = arn }]

    # The app writes nothing to disk.
    readonlyRootFilesystem = true
    user                   = "node"

    healthCheck = {
      command     = ["CMD-SHELL", "wget -q -O /dev/null http://127.0.0.1:${local.api_port}/health || exit 1"]
      interval    = 30
      timeout     = 5
      retries     = 3
      startPeriod = 20
    }

    logConfiguration = {
      logDriver = "awslogs"
      options = {
        awslogs-group         = aws_cloudwatch_log_group.api.name
        awslogs-region        = var.aws_region
        awslogs-stream-prefix = "api"
      }
    }
  }])

  lifecycle {
    precondition {
      condition     = var.api_image_tag != null
      error_message = "Push the backend image first: run scripts/push-api-image.sh (see infra/README.md)."
    }
  }
}

resource "aws_ecs_service" "api" {
  name            = "api"
  cluster         = aws_ecs_cluster.main.id
  task_definition = aws_ecs_task_definition.api.arn
  desired_count   = var.api_desired_count
  launch_type     = "FARGATE"

  # Public subnets with a public IP instead of a NAT gateway; the security
  # group admits the load balancer only.
  network_configuration {
    subnets          = aws_subnet.public[*].id
    security_groups  = [aws_security_group.api.id]
    assign_public_ip = true
  }

  load_balancer {
    target_group_arn = aws_lb_target_group.api.arn
    container_name   = local.api_container
    container_port   = local.api_port
  }

  health_check_grace_period_seconds = 30

  # A deployment whose tasks never become healthy is rolled back.
  deployment_circuit_breaker {
    enable   = true
    rollback = true
  }

  depends_on = [aws_lb_listener_rule.api_from_cloudfront]
}

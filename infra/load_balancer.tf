# Application Load Balancer in front of the API tasks. Only CloudFront can
# reach it: its security group admits CloudFront's origin-facing addresses
# only, and the listener forwards a request only if it carries the secret
# header that the API's distribution adds. Anything else gets a 403.
#
# CloudFront reaches it over HTTP, since a certificate for the load balancer
# would need a domain of our own. Viewers always use HTTPS to CloudFront.

data "aws_ec2_managed_prefix_list" "cloudfront" {
  name = "com.amazonaws.global.cloudfront.origin-facing"
}

resource "random_password" "origin_verify" {
  length  = 48
  special = false
}

resource "aws_security_group" "load_balancer" {
  name        = "${var.project}-alb"
  description = "API load balancer, reachable from CloudFront only"
  vpc_id      = aws_vpc.main.id

  tags = { Name = "${var.project}-alb" }
}

resource "aws_vpc_security_group_ingress_rule" "load_balancer_from_cloudfront" {
  security_group_id = aws_security_group.load_balancer.id
  description       = "HTTP from CloudFront origin-facing servers"
  prefix_list_id    = data.aws_ec2_managed_prefix_list.cloudfront.id
  ip_protocol       = "tcp"
  from_port         = 80
  to_port           = 80
}

resource "aws_vpc_security_group_egress_rule" "load_balancer_to_api" {
  security_group_id            = aws_security_group.load_balancer.id
  description                  = "API tasks"
  referenced_security_group_id = aws_security_group.api.id
  ip_protocol                  = "tcp"
  from_port                    = local.api_port
  to_port                      = local.api_port
}

resource "aws_vpc_security_group_ingress_rule" "api_from_load_balancer" {
  security_group_id            = aws_security_group.api.id
  description                  = "HTTP from the load balancer"
  referenced_security_group_id = aws_security_group.load_balancer.id
  ip_protocol                  = "tcp"
  from_port                    = local.api_port
  to_port                      = local.api_port
}

resource "aws_lb" "api" {
  name               = "${var.project}-api"
  load_balancer_type = "application"
  internal           = false
  subnets            = aws_subnet.public[*].id
  security_groups    = [aws_security_group.load_balancer.id]

  drop_invalid_header_fields = true
  # Below the API's keep-alive timeout (65 s), so the load balancer is the
  # one that closes idle connections.
  idle_timeout = 60
}

resource "aws_lb_target_group" "api" {
  name        = "${var.project}-api"
  target_type = "ip"
  protocol    = "HTTP"
  port        = local.api_port
  vpc_id      = aws_vpc.main.id

  # The API answers 503 on /health for 2 s after SIGTERM; 15 s is enough to
  # drain a task during a deployment.
  deregistration_delay = 15

  # Readiness: a task only receives traffic once it can reach the database.
  health_check {
    path                = "/ready"
    matcher             = "200"
    interval            = 15
    timeout             = 5
    healthy_threshold   = 2
    unhealthy_threshold = 3
  }
}

resource "aws_lb_listener" "api" {
  load_balancer_arn = aws_lb.api.arn
  port              = 80
  protocol          = "HTTP"

  default_action {
    type = "fixed-response"

    fixed_response {
      content_type = "application/json"
      status_code  = "403"
      message_body = jsonencode({ statusCode = 403, code = "FORBIDDEN", message = "Forbidden" })
    }
  }
}

resource "aws_lb_listener_rule" "api_from_cloudfront" {
  listener_arn = aws_lb_listener.api.arn
  priority     = 1

  condition {
    http_header {
      http_header_name = local.origin_verify_header
      values           = [random_password.origin_verify.result]
    }
  }

  action {
    type             = "forward"
    target_group_arn = aws_lb_target_group.api.arn
  }
}

# PostgreSQL on RDS, reachable only from the API tasks and only over TLS.

resource "aws_db_subnet_group" "main" {
  name       = var.project
  subnet_ids = aws_subnet.private[*].id

  tags = { Name = var.project }
}

resource "aws_security_group" "database" {
  name        = "${var.project}-database"
  description = "PostgreSQL, reachable from the API tasks only"
  vpc_id      = aws_vpc.main.id

  tags = { Name = "${var.project}-database" }
}

resource "aws_vpc_security_group_ingress_rule" "database_from_api" {
  security_group_id            = aws_security_group.database.id
  description                  = "PostgreSQL from the API tasks"
  referenced_security_group_id = aws_security_group.api.id
  ip_protocol                  = "tcp"
  from_port                    = 5432
  to_port                      = 5432
}

resource "aws_db_parameter_group" "main" {
  name   = var.project
  family = "postgres${var.db_engine_version}"

  # Connections without TLS are refused.
  # A static parameter: AWS applies it on the next reboot. It is also the
  # default of PostgreSQL 16 and later; declaring it keeps it that way.
  parameter {
    name         = "rds.force_ssl"
    value        = "1"
    apply_method = "pending-reboot"
  }
}

# Letters and digits only, so the password can go into a URL as it is.
resource "random_password" "database" {
  length  = 32
  special = false
}

resource "aws_db_instance" "main" {
  identifier = var.project

  engine               = "postgres"
  engine_version       = var.db_engine_version
  instance_class       = var.db_instance_class
  parameter_group_name = aws_db_parameter_group.main.name

  db_name  = var.db_name
  username = var.db_username
  password = random_password.database.result

  allocated_storage = var.db_allocated_storage
  storage_type      = "gp3"
  storage_encrypted = true

  db_subnet_group_name   = aws_db_subnet_group.main.name
  vpc_security_group_ids = [aws_security_group.database.id]
  publicly_accessible    = false
  multi_az               = false

  backup_retention_period    = 1
  auto_minor_version_upgrade = true
  apply_immediately          = true

  # A short-lived demo: `terraform destroy` removes it without a final
  # snapshot. Turn both on for anything that must keep its data.
  deletion_protection = var.db_deletion_protection
  skip_final_snapshot = true
}

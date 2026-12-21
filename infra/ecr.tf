# Repository of the backend image. scripts/push-api-image.sh builds the image
# and pushes it here, tagged with the commit it was built from.

resource "aws_ecr_repository" "api" {
  name                 = "${var.project}/backend"
  image_tag_mutability = "IMMUTABLE"

  # Lets `terraform destroy` remove the repository with its images.
  force_delete = true

  image_scanning_configuration {
    scan_on_push = true
  }

  encryption_configuration {
    encryption_type = "AES256"
  }
}

resource "aws_ecr_lifecycle_policy" "api" {
  repository = aws_ecr_repository.api.name

  policy = jsonencode({
    rules = [{
      rulePriority = 1
      description  = "Keep the last 10 images"
      selection = {
        tagStatus   = "any"
        countType   = "imageCountMoreThan"
        countNumber = 10
      }
      action = { type = "expire" }
    }]
  })
}

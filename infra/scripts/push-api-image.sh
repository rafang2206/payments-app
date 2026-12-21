#!/usr/bin/env bash
# Builds the backend image for ARM64, pushes it to ECR tagged with the current
# commit, and writes the tag to api-image.auto.tfvars for the next
# `terraform apply`. Uncommitted changes in the backend get a tag of their
# own, so a pushed tag never changes what it points to.
#
# Usage, from infra/:
#   ./scripts/push-api-image.sh
set -euo pipefail

cd "$(dirname "$0")/.."
root="$(git rev-parse --show-toplevel)"
region="$(terraform output -raw aws_region)"
repository_name="$(terraform output -raw project 2>/dev/null || echo payments-app)/backend"
repository="$(aws ecr describe-repositories --region "$region" \
  --repository-names "$repository_name" \
  --query 'repositories[0].repositoryUri' --output text)"

tag="$(git rev-parse --short=12 HEAD)"
if [[ -n "$(git -C "$root" status --porcelain -- apps/backend pnpm-lock.yaml package.json pnpm-workspace.yaml)" ]]; then
  tag="${tag}-dirty-$(date +%Y%m%d%H%M%S)"
fi

# What the tag points to in ECR, if it exists: a runnable image has
# filesystem layers; an attestation pushed by mistake only has in-toto ones.
manifest="$(aws ecr batch-get-image --region "$region" --repository-name "$repository_name" \
  --image-ids imageTag="$tag" --query 'images[0].imageManifest' --output text 2>/dev/null || true)"

if [[ -z "$manifest" || "$manifest" == "None" ]]; then
  aws ecr get-login-password --region "$region" |
    docker login --username AWS --password-stdin "${repository%%/*}"
  # One plain image manifest, without provenance or SBOM attestations: with
  # Docker's containerd image store, those are pushed as an index whose parts
  # all take the tag, and ECR's immutable tags refuse the second one.
  docker build --platform linux/arm64 --provenance=false --sbom=false \
    -f "$root/apps/backend/Dockerfile" -t "$repository:$tag" "$root"
  docker push "$repository:$tag"
elif [[ "$manifest" == *"image.rootfs.diff.tar"* || "$manifest" == *"image.layer.v1.tar"* ]]; then
  echo "Image $repository:$tag is already in ECR."
else
  echo "The tag $tag in ECR is not a runnable image." >&2
  echo "Delete it and run this script again:" >&2
  echo "  aws ecr batch-delete-image --region $region --repository-name $repository_name --image-ids imageTag=$tag" >&2
  exit 1
fi

printf 'api_image_tag = "%s"\n' "$tag" > api-image.auto.tfvars
echo
echo "api_image_tag = \"$tag\" written to infra/api-image.auto.tfvars."
echo "Next: terraform apply"

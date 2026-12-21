#!/usr/bin/env bash
# Builds the frontend against the deployed API, uploads it to S3 and clears
# CloudFront's cache of the files that are not fingerprinted.
#
# The gateway's sandbox URL and public key are read from the same SSM
# parameters the API uses. Both end up in the public bundle by design: no
# secret is read here.
#
# Usage, from infra/ after `terraform apply`:
#   ./scripts/deploy-frontend.sh
set -euo pipefail

cd "$(dirname "$0")/.."
root="$(git rev-parse --show-toplevel)"
region="$(terraform output -raw aws_region)"
prefix="$(terraform output -raw parameter_prefix)"
bucket="$(terraform output -raw frontend_bucket)"
distribution="$(terraform output -raw frontend_distribution_id)"

parameter() {
  aws ssm get-parameter --region "$region" --name "$prefix/$1" \
    --with-decryption --query 'Parameter.Value' --output text
}

echo "Building the frontend..."
VITE_API_URL="$(terraform output -raw api_url)" \
  VITE_PAYMENT_API_URL="$(parameter PAYMENT_API_URL)" \
  VITE_PAYMENT_PUBLIC_KEY="$(parameter PAYMENT_PUBLIC_KEY)" \
  pnpm --dir "$root/apps/frontend" build

dist="$root/apps/frontend/dist"

# Fingerprinted files never change under the same name: cached for a year.
aws s3 sync "$dist/assets" "s3://$bucket/assets" --region "$region" --delete \
  --cache-control "public, max-age=31536000, immutable"

# Everything else (index.html, favicon, product images) is revalidated on
# every visit, so a new deployment shows up at once.
aws s3 sync "$dist" "s3://$bucket" --region "$region" --delete \
  --exclude "assets/*" --cache-control "public, max-age=0, must-revalidate"

aws cloudfront create-invalidation --distribution-id "$distribution" \
  --paths "/index.html" "/" "/favicon.svg" "/products/*" \
  --query 'Invalidation.Id' --output text >/dev/null

echo
echo "Deployed: $(terraform output -raw frontend_url)"

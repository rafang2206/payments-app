#!/usr/bin/env bash
# Asks for each payment gateway setting and stores it in SSM Parameter Store
# as a SecureString. Values are read without echo, so they never show on
# screen, in the shell history or in Terraform's state. Press Enter to keep a
# parameter as it is.
#
# Usage, from infra/ after `terraform apply`:
#   ./scripts/set-gateway-parameters.sh
set -euo pipefail

cd "$(dirname "$0")/.."
region="$(terraform output -raw aws_region)"
names="$(terraform output -json gateway_parameter_names | tr -d '[]"' | tr ',' ' ')"

for name in $names; do
  read -rsp "${name##*/} (Enter to skip): " value
  echo
  if [[ -n "$value" ]]; then
    aws ssm put-parameter --region "$region" --name "$name" \
      --type SecureString --overwrite --value "$value" >/dev/null
    echo "  saved"
  fi
  unset value
done

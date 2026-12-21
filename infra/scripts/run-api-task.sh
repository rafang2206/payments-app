#!/usr/bin/env bash
# Runs a one-off task with the API's image, settings and network, waits for
# it to finish and prints its logs. The database is only reachable from
# inside the VPC, so migrations and the seed run this way.
#
# Usage, from infra/:
#   ./scripts/run-api-task.sh migrate   # applies pending migrations
#   ./scripts/run-api-task.sh seed      # loads the sample products (repeatable)
set -euo pipefail

case "${1:-}" in
  migrate)
    command='["node","node_modules/typeorm/cli.js","-d","dist/shared/infrastructure/database/data-source.js","migration:run"]'
    ;;
  seed)
    command='["node","dist/shared/infrastructure/database/seeds/run-seeds.js"]'
    ;;
  *)
    echo "Usage: $0 migrate|seed" >&2
    exit 2
    ;;
esac

cd "$(dirname "$0")/.."
region="$(terraform output -raw aws_region)"
cluster="$(terraform output -raw api_cluster)"
task_definition="$(terraform output -raw api_task_definition)"
security_group="$(terraform output -raw api_security_group)"
log_group="$(terraform output -raw api_log_group)"
subnets="$(terraform output -json api_subnets | tr -d '[]" \n')"

task="$(aws ecs run-task --region "$region" \
  --cluster "$cluster" \
  --task-definition "$task_definition" \
  --launch-type FARGATE \
  --count 1 \
  --network-configuration "awsvpcConfiguration={subnets=[$subnets],securityGroups=[$security_group],assignPublicIp=ENABLED}" \
  --overrides "{\"containerOverrides\":[{\"name\":\"api\",\"command\":$command}]}" \
  --query 'tasks[0].taskArn' --output text)"
task_id="${task##*/}"

echo "Running '$1' as task $task_id; waiting for it to finish..."
aws ecs wait tasks-stopped --region "$region" --cluster "$cluster" --tasks "$task"

aws logs get-log-events --region "$region" \
  --log-group-name "$log_group" --log-stream-name "api/api/$task_id" \
  --query 'events[].message' --output text | tr '\t' '\n' || true

exit_code="$(aws ecs describe-tasks --region "$region" --cluster "$cluster" --tasks "$task" \
  --query 'tasks[0].containers[0].exitCode' --output text)"
if [[ "$exit_code" != "0" ]]; then
  reason="$(aws ecs describe-tasks --region "$region" --cluster "$cluster" --tasks "$task" \
    --query 'tasks[0].stoppedReason' --output text)"
  echo "'$1' failed (exit code $exit_code): $reason" >&2
  exit 1
fi
echo "'$1' finished."

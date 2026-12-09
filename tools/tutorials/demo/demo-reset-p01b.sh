#!/bin/sh
# Before a take of parent video 1b: removes Taylor Brooks' Keycloak login (local demo realm only) and runs demo-seed-p01b.sql.
set -e
cd "$(dirname "$0")"
TOKEN=$(curl -s -X POST http://localhost:8180/realms/master/protocol/openid-connect/token -d grant_type=password -d client_id=admin-cli -d username=admin -d password=admin | python3 -c "import sys,json;print(json.load(sys.stdin)['access_token'])")
for ID in $(curl -s "http://localhost:8180/admin/realms/cricketlegend/users?email=taylor.brooks@example.test" -H "Authorization: Bearer $TOKEN" | python3 -c "import sys,json;print(' '.join(u['id'] for u in json.load(sys.stdin)))"); do
  curl -s -X DELETE "http://localhost:8180/admin/realms/cricketlegend/users/$ID" -H "Authorization: Bearer $TOKEN"
done
docker exec -i database_db_1 psql -U cricket -d cricketlegend_platform_164 -v ON_ERROR_STOP=1 -q < demo-seed-p01b.sql
echo "p01b demo reset"

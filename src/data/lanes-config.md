```yaml devlanes
services:
  api:
    run: pnpm --filter api dev
    hosts: "api.${{ lane.domain }}"
  web:
    preset: vite
    hosts: "${{ lane.domain }}"
    env:
      VITE_API_URL: "${{ services.api.public_url }}"

infra:
  compose: docker-compose.yml

lanes:
  vars:
    db_name: myapp_${{ lane.name }}

global_env:
  PGPORT: "${{ infra.postgres.port }}"
  PGDATABASE: "${{ lane.db_name }}"
```

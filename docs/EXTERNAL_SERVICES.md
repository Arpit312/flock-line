# EXTERNAL_SERVICES.md — External Integrations Setup

| Service | Purpose | Dev Mode | Production Setup |
|---|---|---|---|
| MongoDB Atlas (Mumbai) | Primary DB + time-series readings | `docker compose -f infra/docker-compose.dev.yml up -d` | Set `MONGODB_URI` in secret manager |
| Redis | Distributed rate limit / queues / live cache | Docker Redis or graceful in-memory fallback in single-node dev | Set `REDIS_URL` |
| EMQX MQTT Broker | IoT device telemetry ingestion | Docker EMQX (`MQTT_ENABLED=true`) | Set `MQTT_URL`, username/password, TLS |
| MSG91 / Twilio | OTP & SMS alerts | `OTP_DEV_CONSOLE=true` (logs OTP to server terminal in dev only) | Set `OTP_DEV_CONSOLE=false` + provider keys |
| OpenWeather | Local farm heat-risk & weather forecast | Optional | Set `OPENWEATHER_API_KEY` |

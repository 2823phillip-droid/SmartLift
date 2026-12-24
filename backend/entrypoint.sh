#!/bin/sh
set -e

# Production Postgres schema is migration-managed (Fly injects DATABASE_URL).
# Runs once before gunicorn forks its workers.
alembic upgrade head

exec gunicorn main:app -k uvicorn.workers.UvicornWorker --bind 0.0.0.0:8000 --workers 2 --access-logfile -

SHELL := /bin/bash

# Resolve repo root relative to this Makefile's own location, not the CWD,
# so `make -C ops/backup ...` and `cd ops/backup && make ...` both work.
ROOT_DIR := $(abspath $(dir $(abspath $(lastword $(MAKEFILE_LIST))))/../..)
BACKUP_DIR ?= /opt/backups/restpoint
BACKUP_ENV ?= $(CURDIR)/.env.example
COMPOSE_FILE ?= $(ROOT_DIR)/docker-compose.prod.yml
BACKUP_STAMP ?=
CONFIRM_RESTORE ?=
BACKUP_SOURCE ?= r2
RESTORE_UPLOADS ?= YES

.PHONY: help check install-aws backup verify restore restore-local install-systemd status logs

help:
	@echo "Restpoint backup commands"
	@echo "  make backup                                      Create R2 backup"
	@echo "  make verify                                     Verify latest R2 backup"
	@echo "  make restore BACKUP_STAMP=... CONFIRM_RESTORE=YES"
	@echo "                                                  Restore databases and uploads"
	@echo "  make restore-local BACKUP_STAMP=... CONFIRM_RESTORE=YES"
	@echo "                                                  Restore from local snapshot"
	@echo "  make install-aws                                Install AWS CLI v2 (Docker host)"
	@echo "  make install-systemd                            Install and enable hourly timer"
	@echo "  make status                                     Show timer status"
	@echo "  make logs                                       Show latest backup logs"

check:
	@test -f "$(BACKUP_ENV)" || { echo "Missing backup environment: $(BACKUP_ENV)" >&2; exit 1; }
	@test -f "$(COMPOSE_FILE)" || { echo "Missing compose file: $(COMPOSE_FILE)" >&2; exit 1; }
	@command -v aws >/dev/null || { echo "aws CLI is required. Run: make install-aws" >&2; exit 1; }
	@command -v docker >/dev/null || { echo "docker is required" >&2; exit 1; }
	@test -x "$(CURDIR)/backup-to-r2.sh" || { echo "backup-to-r2.sh must be executable" >&2; exit 1; }

install-aws:
	@command -v curl >/dev/null 2>&1 || { echo "Installing curl and unzip via apt..."; DEBIAN_FRONTEND=noninteractive apt-get update -y && DEBIAN_FRONTEND=noninteractive apt-get install -y curl unzip; }
	@command -v unzip >/dev/null 2>&1 || { echo "Installing unzip via apt..."; DEBIAN_FRONTEND=noninteractive apt-get update -y && DEBIAN_FRONTEND=noninteractive apt-get install -y unzip; }
	curl -fsSL https://awscli.amazonaws.com/awscli-exe-linux-x86_64.zip -o /tmp/awscliv2.zip
	unzip -o -q /tmp/awscliv2.zip -d /tmp
	/tmp/aws/install
	rm -rf /tmp/aws /tmp/awscliv2.zip
	@echo "AWS CLI installed: $$(aws --version)"

backup: check
	@set -a; source "$(BACKUP_ENV)"; set +a; export COMPOSE_FILE="$(COMPOSE_FILE)" BACKUP_DIR="$(BACKUP_DIR)"; \
		"$(CURDIR)/backup-to-r2.sh"

verify: check
	@set -a; source "$(BACKUP_ENV)"; set +a; export BACKUP_DIR="$(BACKUP_DIR)"; \
		"$(CURDIR)/backup-restore-test.sh"

restore: check
	@test -n "$(BACKUP_STAMP)" || { echo "Set BACKUP_STAMP=YYYYMMDDTHHMMSSZ" >&2; exit 1; }
	@test "$(CONFIRM_RESTORE)" = "YES" || { echo "Set CONFIRM_RESTORE=YES to confirm restore" >&2; exit 1; }
	@set -a; source "$(BACKUP_ENV)"; set +a; export COMPOSE_FILE="$(COMPOSE_FILE)" BACKUP_DIR="$(BACKUP_DIR)"; \
		CONFIRM_RESTORE=YES BACKUP_STAMP="$(BACKUP_STAMP)" BACKUP_SOURCE=r2 RESTORE_UPLOADS="$(RESTORE_UPLOADS)" \
		"$(CURDIR)/restore-from-r2.sh"

restore-local: check
	@test -n "$(BACKUP_STAMP)" || { echo "Set BACKUP_STAMP=YYYYMMDDTHHMMSSZ" >&2; exit 1; }
	@test "$(CONFIRM_RESTORE)" = "YES" || { echo "Set CONFIRM_RESTORE=YES to confirm restore" >&2; exit 1; }
	@set -a; source "$(BACKUP_ENV)"; set +a; export COMPOSE_FILE="$(COMPOSE_FILE)" BACKUP_DIR="$(BACKUP_DIR)"; \
		CONFIRM_RESTORE=YES BACKUP_STAMP="$(BACKUP_STAMP)" BACKUP_SOURCE=local RESTORE_UPLOADS="$(RESTORE_UPLOADS)" \
		"$(CURDIR)/restore-from-r2.sh"

install-systemd: check
	@sudo install -d -m 700 /etc/restpoint
	@sudo install -m 600 "$(BACKUP_ENV)" /etc/restpoint/backup.env
	@sudo install -m 0644 "$(CURDIR)/restpoint-backup.service" /etc/systemd/system/restpoint-backup.service
	@sudo install -m 0644 "$(CURDIR)/restpoint-backup.timer" /etc/systemd/system/restpoint-backup.timer
	@sudo systemctl daemon-reload
	@sudo systemctl enable --now restpoint-backup.timer
	@echo "Backup timer installed. Run 'make backup' to test immediately."

status:
	@systemctl list-timers restpoint-backup.timer
	@sudo systemctl status restpoint-backup.service --no-pager || true

logs:
	@sudo journalctl -u restpoint-backup.service -n 100 --no-pager

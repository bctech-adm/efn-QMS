# Standard contract — CI and Claude only ever call these targets.
# Monorepo: each app in apps/* has its own Makefile with setup/dev/lint/test/build.

.PHONY: setup dev dev-web dev-api lint test build migrate up down logs

COMPOSE ?= docker compose
APPS := $(wildcard apps/*)

setup:   ## install deps, copy .env
	@test -f .env || cp .env.example .env
	@for d in $(APPS); do $(MAKE) -C $$d setup || exit 1; done

dev:     ## db in docker, web (:3000) + api (:3001) locally with hot reload
	$(COMPOSE) up -d db
	$(MAKE) -j2 dev-web dev-api

dev-web:
	$(MAKE) -C apps/web dev

dev-api:
	PORT=3001 $(MAKE) -C apps/api dev

lint:    ## lint + format check
	@for d in $(APPS); do $(MAKE) -C $$d lint || exit 1; done

test:    ## unit/integration tests
	@for d in $(APPS); do $(MAKE) -C $$d test || exit 1; done

build:   ## build docker images
	$(COMPOSE) build

migrate:
	$(MAKE) -C apps/api migrate

up:
	$(COMPOSE) up -d

down:
	$(COMPOSE) down

logs:
	$(COMPOSE) logs -f --tail=100

.PHONY: setup dev lint test build migrate

setup:
	npm ci

dev:
	npm run start:dev

lint:
	npm run lint && npx prettier --check "src/**/*.ts" "test/**/*.ts"

test:
	npm test

build:
	npm run build

migrate:
	@echo "api migrate: n/a (no ORM yet)"

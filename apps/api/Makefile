.PHONY: setup dev lint test build migrate migration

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
	npx drizzle-kit migrate

migration:  ## generate SQL from src/db/schema.ts
	npx drizzle-kit generate

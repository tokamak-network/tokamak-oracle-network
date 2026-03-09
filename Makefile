.PHONY: up down deploy-local setup-env clean

# Default: start everything
up: setup-env
	cd docker && ./run-mprocs.sh

down:
	cd docker && docker compose down

# Deploy contracts and update .env
deploy-local: setup-env
	cd scripts && ./deploy-local.sh

# Initial setup: create .env if it doesn't exist
setup-env:
	@if [ ! -f docker/.env ]; then \
		echo "Creating docker/.env from docker/.env.example..."; \
		cp docker/.env.example docker/.env; \
	fi

clean:
	cd docker && docker compose down -v
	rm -f docker/.env

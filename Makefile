SHELL := /bin/bash
BIN := bin/pd2-server
DIST := dist

.PHONY: install dev build server run check clean

install:
	npm ci

dev:
	npm run dev

build: $(DIST)/index.html $(BIN)

$(DIST)/index.html: $(shell find src public -type f 2>/dev/null) index.html vite.config.ts package.json
	npm run build
	@touch $(DIST)/index.html

$(BIN): $(wildcard server/*.go) server/go.mod
	@mkdir -p bin
	cd server && CGO_ENABLED=0 go build -trimpath -ldflags "-s -w" -o ../$(BIN) .

server: $(BIN)

run: build
	./$(BIN) -addr :8080 -data data/builds.json -dist $(DIST)

check:
	npm run build
	cd server && CGO_ENABLED=0 go vet ./... && CGO_ENABLED=0 go build ./...

clean:
	rm -rf $(DIST) bin data/builds.json

# GeoQuiz build targets. The binary is static (CGO off) so it runs under the
# hardened systemd unit (NoExecPaths=/) and the Landlock/seccomp sandbox.
VERSION ?= $(shell git describe --tags --always --dirty 2>/dev/null || echo dev)
GO      ?= go
BIN     := bin/geoquiz
LDFLAGS := -s -w -X main.version=$(VERSION)

.PHONY: climate images-missing all build run test vet check images install clean

all: build

build:
	CGO_ENABLED=0 $(GO) build -trimpath -ldflags '$(LDFLAGS)' -o $(BIN) ./cmd/geoquiz

run: build
	$(BIN) -port 8080 -data-dir ./data -sandbox=false

test:
	$(GO) test ./...

vet:
	$(GO) vet ./...

check: vet test
	@test -z "$$(gofmt -l cmd internal)" || (gofmt -l cmd internal; exit 1)

# Fetch freely licensed photos from Wikimedia Commons (needs Pillow).
images:
	python3 tools/fetch-images.py

images-missing:
	python3 tools/fetch-images.py --missing

# re-read the city and country temperatures from Wikipedia
climate:
	python3 tools/fetch-climate.py

install: build
	sudo scripts/install.sh

clean:
	rm -f $(BIN)

package main

import (
	"context"
	"errors"
	"flag"
	"log"
	"net/http"
	"os"
	"os/signal"
	"path/filepath"
	"strings"
	"syscall"
	"time"
)

func envOr(key, fallback string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return fallback
}

func main() {
	addr := flag.String("addr", envOr("PD2_ADDR", ":8080"), "listen address")
	dataPath := flag.String("data", envOr("PD2_DATA", "data/builds.json"), "path to the builds store")
	linksPath := flag.String("links", envOr("PD2_LINKS", ""), "path to the short-link store (defaults to links.json next to -data)")
	distDir := flag.String("dist", envOr("PD2_DIST", "dist"), "path to the built frontend")
	flag.Parse()

	// Production passes only -data, so the link store must land beside it.
	if *linksPath == "" {
		*linksPath = filepath.Join(filepath.Dir(*dataPath), "links.json")
	}

	store, err := NewStore(*dataPath)
	if err != nil {
		log.Fatalf("store: %v", err)
	}
	links, err := NewLinkStore(*linksPath)
	if err != nil {
		log.Fatalf("link store: %v", err)
	}

	a := &api{store: store, links: links}
	mux := http.NewServeMux()
	mux.HandleFunc("GET /api/health", func(w http.ResponseWriter, _ *http.Request) {
		writeJSON(w, http.StatusOK, map[string]any{"ok": true, "time": time.Now().UTC()})
	})
	mux.HandleFunc("GET /api/builds", a.list)
	mux.HandleFunc("POST /api/builds", a.create)
	mux.HandleFunc("POST /api/builds/{id}/like", a.like)
	mux.HandleFunc("POST /api/builds/{id}/view", a.view)
	mux.HandleFunc("POST /api/shorten", a.shorten)
	mux.HandleFunc("GET /s/{id}", a.resolve)
	mux.HandleFunc("/api/", func(w http.ResponseWriter, _ *http.Request) {
		writeError(w, http.StatusNotFound, "not found")
	})
	mux.Handle("/", spa(*distDir))

	srv := &http.Server{
		Addr:              *addr,
		Handler:           withHeaders(withLogging(mux)),
		ReadHeaderTimeout: 5 * time.Second,
		ReadTimeout:       15 * time.Second,
		WriteTimeout:      15 * time.Second,
		IdleTimeout:       60 * time.Second,
	}

	done := make(chan struct{})
	go func() {
		sig := make(chan os.Signal, 1)
		signal.Notify(sig, syscall.SIGINT, syscall.SIGTERM)
		<-sig
		ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
		defer cancel()
		if err := srv.Shutdown(ctx); err != nil {
			log.Printf("shutdown: %v", err)
		}
		close(done)
	}()

	log.Printf("serving %s on %s, store %s", *distDir, *addr, *dataPath)
	if err := srv.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
		log.Fatalf("listen: %v", err)
	}
	<-done
}

// spa serves static assets from dir and falls back to index.html for client routes.
func spa(dir string) http.Handler {
	fs := http.FileServer(http.Dir(dir))
	index := filepath.Join(dir, "index.html")

	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodGet && r.Method != http.MethodHead {
			http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
			return
		}

		clean := filepath.Clean("/" + r.URL.Path)
		file := filepath.Join(dir, filepath.FromSlash(clean))
		switch clean {
		case "/robots.txt":
			w.Header().Set("Content-Type", "text/plain; charset=utf-8")
		case "/sitemap.xml":
			w.Header().Set("Content-Type", "application/xml; charset=utf-8")
		}
		if strings.HasPrefix(clean, "/assets/") {
			w.Header().Set("Cache-Control", "public, max-age=31536000, immutable")
		}

		if info, err := os.Stat(file); err == nil && !info.IsDir() {
			fs.ServeHTTP(w, r)
			return
		}
		if strings.HasPrefix(clean, "/assets/") {
			http.NotFound(w, r)
			return
		}
		http.ServeFile(w, r, index)
	})
}

func withHeaders(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		h := w.Header()
		h.Set("X-Content-Type-Options", "nosniff")
		h.Set("X-Frame-Options", "DENY")
		h.Set("Referrer-Policy", "strict-origin-when-cross-origin")
		h.Set("Content-Security-Policy", "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'")
		next.ServeHTTP(w, r)
	})
}

type statusWriter struct {
	http.ResponseWriter
	status int
}

func (w *statusWriter) WriteHeader(code int) {
	w.status = code
	w.ResponseWriter.WriteHeader(code)
}

func withLogging(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		start := time.Now()
		sw := &statusWriter{ResponseWriter: w, status: http.StatusOK}
		next.ServeHTTP(sw, r)
		log.Printf("%s %s %d %s", r.Method, r.URL.Path, sw.status, time.Since(start).Round(time.Microsecond))
	})
}

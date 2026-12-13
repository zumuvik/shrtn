package main

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"testing"
)

func newTestLinkStore(t *testing.T) *LinkStore {
	t.Helper()
	path := filepath.Join(t.TempDir(), "links.json")
	store, err := NewLinkStore(path)
	if err != nil {
		t.Fatalf("NewLinkStore: %v", err)
	}
	return store
}

func TestLinkPutGetRoundTrip(t *testing.T) {
	s := newTestLinkStore(t)
	id, err := s.Put("AkMAAAAAAAAg")
	if err != nil {
		t.Fatalf("Put: %v", err)
	}
	if !validLinkID(id) {
		t.Fatalf("issued id %q is not %d base62 chars", id, linkIDLen)
	}
	code, ok := s.Get(id)
	if !ok || code != "AkMAAAAAAAAg" {
		t.Fatalf("Get(%q) = %q,%v", id, code, ok)
	}
}

// Re-shares must not grow the store, otherwise copying one link in chat a
// hundred times writes a hundred records.
func TestLinkPutIsIdempotent(t *testing.T) {
	s := newTestLinkStore(t)
	first, err := s.Put("AAAA")
	if err != nil {
		t.Fatalf("Put: %v", err)
	}
	for i := 0; i < 5; i++ {
		again, err := s.Put("AAAA")
		if err != nil {
			t.Fatalf("Put repeat %d: %v", i, err)
		}
		if again != first {
			t.Fatalf("repeat Put returned %q, want %q", again, first)
		}
	}
	if s.Len() != 1 {
		t.Fatalf("store grew to %d entries, want 1", s.Len())
	}
}

func TestLinkPutRejectsJunkCodes(t *testing.T) {
	s := newTestLinkStore(t)
	for _, code := range []string{
		"",
		"has space",
		"javascript:alert(1)",
		"//evil.example",
		"a+b/c",
		"<img src=x>",
		strings.Repeat("A", linkMaxCodeBytes+1),
	} {
		if _, err := s.Put(code); err == nil {
			t.Fatalf("Put(%q) accepted a bad code", code)
		}
	}
	if s.Len() != 0 {
		t.Fatalf("rejected codes stored anyway: %d", s.Len())
	}
}

func TestValidLinkIDShape(t *testing.T) {
	if !validLinkID("Ab3xY9") {
		t.Fatal("valid base62 id rejected")
	}
	for _, id := range []string{"", "short", "toolong1", "has-dash", "has space", "Юзер"} {
		if validLinkID(id) {
			t.Fatalf("validLinkID(%q) = true, want false", id)
		}
	}
}

func TestLinkStorePersistsAcrossRestart(t *testing.T) {
	path := filepath.Join(t.TempDir(), "links.json")
	s, err := NewLinkStore(path)
	if err != nil {
		t.Fatalf("NewLinkStore: %v", err)
	}
	id, err := s.Put("R2VsdmV0")
	if err != nil {
		t.Fatalf("Put: %v", err)
	}

	reopened, err := NewLinkStore(path)
	if err != nil {
		t.Fatalf("reopen: %v", err)
	}
	code, ok := reopened.Get(id)
	if !ok || code != "R2VsdmV0" {
		t.Fatalf("reopened Get(%q) = %q,%v", id, code, ok)
	}
}

func TestLinkStoreIgnoresCorruptEntries(t *testing.T) {
	path := filepath.Join(t.TempDir(), "links.json")
	// Only "goodon" is a well-formed id with a non-empty code; the rest must be
	// dropped instead of crashing the load or shadowing a real link.
	raw := `{"bad-id":{"code":"x"},"abc":{"code":"ZZZZ"},"goodon":{"code":"AAAA"},"emptycode":{"code":""}}`
	if err := os.WriteFile(path, []byte(raw), 0o644); err != nil {
		t.Fatalf("write: %v", err)
	}
	s, err := NewLinkStore(path)
	if err != nil {
		t.Fatalf("NewLinkStore on dirty file: %v", err)
	}
	if _, ok := s.Get("bad-id"); ok {
		t.Fatal("id outside the base62 alphabet loaded")
	}
	if _, ok := s.Get("abc"); ok {
		t.Fatal("wrong-length id loaded")
	}
	if _, ok := s.Get("emptycode"); ok {
		t.Fatal("entry with an empty code loaded")
	}
	if code, ok := s.Get("goodon"); !ok || code != "AAAA" {
		t.Fatalf("valid entry lost: %q,%v", code, ok)
	}
	if s.Len() != 1 {
		t.Fatalf("store len = %d, want 1", s.Len())
	}
}

func TestShortenAndResolveEndpoints(t *testing.T) {
	a := &api{links: newTestLinkStore(t)}

	// The codec emits unpadded base64url, so the fixture must not contain "=".
	body := strings.NewReader(`{"code":"AwMAAAAAAAAgAAAA"}`)
	req := httptest.NewRequest(http.MethodPost, "/api/shorten", body)
	rec := httptest.NewRecorder()
	a.shorten(rec, req)
	if rec.Code != http.StatusCreated {
		t.Fatalf("shorten status = %d, want 201 (%s)", rec.Code, rec.Body.String())
	}
	var out struct {
		ID   string `json:"id"`
		Path string `json:"path"`
	}
	if err := json.Unmarshal(rec.Body.Bytes(), &out); err != nil {
		t.Fatalf("shorten body: %v", err)
	}
	if !validLinkID(out.ID) || out.Path != "/s/"+out.ID {
		t.Fatalf("shorten payload = %+v", out)
	}

	req = httptest.NewRequest(http.MethodGet, "/s/"+out.ID, nil)
	req.SetPathValue("id", out.ID)
	rec = httptest.NewRecorder()
	a.resolve(rec, req)
	if rec.Code != http.StatusFound {
		t.Fatalf("resolve status = %d, want 302", rec.Code)
	}
	loc := rec.Header().Get("Location")
	if loc != "/#b=AwMAAAAAAAAgAAAA" {
		t.Fatalf("Location = %q", loc)
	}
	if !strings.HasPrefix(loc, "/#b=") {
		t.Fatalf("redirect escaped the origin: %q", loc)
	}
}

func TestShortenRejectsBadRequests(t *testing.T) {
	a := &api{links: newTestLinkStore(t)}

	for _, body := range []string{`{}`, `{"code":""}`, `{"code":"not base64!"}`, `{"junk":"x"}`} {
		req := httptest.NewRequest(http.MethodPost, "/api/shorten", strings.NewReader(body))
		rec := httptest.NewRecorder()
		a.shorten(rec, req)
		if rec.Code != http.StatusBadRequest {
			t.Fatalf("shorten(%s) status = %d, want 400", body, rec.Code)
		}
	}

	req := httptest.NewRequest(http.MethodGet, "/s/zzzzzz", nil)
	req.SetPathValue("id", "zzzzzz")
	rec := httptest.NewRecorder()
	a.resolve(rec, req)
	if rec.Code != http.StatusNotFound {
		t.Fatalf("unknown id status = %d, want 404", rec.Code)
	}
}

func TestResolveRejectsMalformedID(t *testing.T) {
	a := &api{links: newTestLinkStore(t)}
	for _, id := range []string{"nope", "..", "%2e%2e"} {
		req := httptest.NewRequest(http.MethodGet, "/s/"+id, nil)
		req.SetPathValue("id", id)
		rec := httptest.NewRecorder()
		a.resolve(rec, req)
		if rec.Code != http.StatusNotFound {
			t.Fatalf("resolve(%q) status = %d, want 404", id, rec.Code)
		}
	}
}

// The handler is reachable from many tabs at once; a data race here would corrupt
// the JSON file on disk.
func TestLinkStoreConcurrentPut(t *testing.T) {
	s := newTestLinkStore(t)
	var wg sync.WaitGroup
	ids := make([]string, 32)
	for i := range ids {
		wg.Add(1)
		go func(i int) {
			defer wg.Done()
			id, err := s.Put("code-" + strings.Repeat("A", i%8+1))
			if err != nil {
				t.Errorf("Put %d: %v", i, err)
				return
			}
			ids[i] = id
		}(i)
	}
	wg.Wait()

	seen := map[string]bool{}
	for _, id := range ids {
		if id != "" {
			seen[id] = true
		}
	}
	if len(seen) != 8 {
		t.Fatalf("distinct ids = %d, want 8 (one per distinct code)", len(seen))
	}
	if s.Len() != 8 {
		t.Fatalf("store len = %d, want 8", s.Len())
	}
}

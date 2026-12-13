package main

import (
	"crypto/rand"
	"encoding/json"
	"errors"
	"math/big"
	"os"
	"path/filepath"
	"sync"
	"time"
)

// Short links map a tiny random id to a full codec string so shared URLs read
// as shrtn.xyz/s/Ab3Kx9 instead of a multi-hundred-character hash.
const (
	linkIDAlphabet   = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz"
	linkIDLen        = 6
	linkMaxCodeBytes = 4096
	linkMaxEntries   = 50000
)

type linkRecord struct {
	Code      string    `json:"code"`
	CreatedAt time.Time `json:"createdAt"`
}

// LinkStore is a persisted id -> code map. Concurrent handlers may create links,
// so every read and write runs under the mutex; persistence is best-effort like
// the builds store.
type LinkStore struct {
	mu    sync.RWMutex
	path  string
	items map[string]linkRecord
	order []string
}

func NewLinkStore(path string) (*LinkStore, error) {
	s := &LinkStore{path: path, items: map[string]linkRecord{}}
	if err := s.load(); err != nil {
		return nil, err
	}
	return s, nil
}

func (s *LinkStore) load() error {
	raw, err := os.ReadFile(s.path)
	if errors.Is(err, os.ErrNotExist) {
		return nil
	}
	if err != nil {
		return err
	}
	if len(raw) == 0 {
		return nil
	}
	var items map[string]linkRecord
	if err := json.Unmarshal(raw, &items); err != nil {
		return err
	}
	for id, rec := range items {
		if !validLinkID(id) || rec.Code == "" {
			continue
		}
		s.items[id] = rec
		s.order = append(s.order, id)
	}
	return nil
}

func (s *LinkStore) persistLocked() error {
	if err := os.MkdirAll(filepath.Dir(s.path), 0o755); err != nil {
		return err
	}
	raw, err := json.MarshalIndent(s.items, "", "  ")
	if err != nil {
		return err
	}
	tmp := s.path + ".tmp"
	if err := os.WriteFile(tmp, raw, 0o644); err != nil {
		return err
	}
	return os.Rename(tmp, s.path)
}

// validLinkCode accepts only the base64url alphabet the front-end codec emits,
// so a stored value can never smuggle markup, a scheme or a redirect target.
func validLinkCode(code string) bool {
	for i := 0; i < len(code); i++ {
		c := code[i]
		if (c >= '0' && c <= '9') || (c >= 'A' && c <= 'Z') || (c >= 'a' && c <= 'z') || c == '-' || c == '_' {
			continue
		}
		return false
	}
	return true
}

func validLinkID(id string) bool {
	if len(id) != linkIDLen {
		return false
	}
	for i := 0; i < len(id); i++ {
		c := id[i]
		if (c >= '0' && c <= '9') || (c >= 'A' && c <= 'Z') || (c >= 'a' && c <= 'z') {
			continue
		}
		return false
	}
	return true
}

func newLinkID() (string, error) {
	out := make([]byte, linkIDLen)
	for i := range out {
		n, err := rand.Int(rand.Reader, big.NewInt(int64(len(linkIDAlphabet))))
		if err != nil {
			return "", err
		}
		out[i] = linkIDAlphabet[n.Int64()]
	}
	return string(out), nil
}

// Put stores code under a fresh id, or returns the id that already points at it.
func (s *LinkStore) Put(code string) (string, error) {
	if code == "" || len(code) > linkMaxCodeBytes || !validLinkCode(code) {
		return "", errors.New("invalid build code")
	}
	s.mu.Lock()
	defer s.mu.Unlock()

	for id, rec := range s.items {
		if rec.Code == code {
			return id, nil
		}
	}

	var id string
	for attempt := 0; attempt < 16; attempt++ {
		candidate, err := newLinkID()
		if err != nil {
			return "", err
		}
		if _, taken := s.items[candidate]; !taken {
			id = candidate
			break
		}
	}
	if id == "" {
		return "", errors.New("could not allocate a short id")
	}

	s.items[id] = linkRecord{Code: code, CreatedAt: time.Now().UTC()}
	s.order = append(s.order, id)
	// Keep the file bounded: the ids shared longest ago are the least likely to
	// be clicked again, so drop them FIFO rather than refusing new links.
	for len(s.items) > linkMaxEntries && len(s.order) > 0 {
		oldest := s.order[0]
		s.order = s.order[1:]
		delete(s.items, oldest)
	}
	if err := s.persistLocked(); err != nil {
		delete(s.items, id)
		for i, existing := range s.order {
			if existing == id {
				s.order = append(s.order[:i], s.order[i+1:]...)
				break
			}
		}
		return "", err
	}
	return id, nil
}

func (s *LinkStore) Get(id string) (string, bool) {
	s.mu.RLock()
	defer s.mu.RUnlock()
	rec, ok := s.items[id]
	if !ok || rec.Code == "" {
		return "", false
	}
	return rec.Code, true
}

func (s *LinkStore) Len() int {
	s.mu.RLock()
	defer s.mu.RUnlock()
	return len(s.items)
}

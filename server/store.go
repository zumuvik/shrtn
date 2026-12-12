package main

import (
	"encoding/json"
	"errors"
	"os"
	"path/filepath"
	"sort"
	"sync"
	"time"
)

// BuildState mirrors the compact front-end build state.
type BuildState struct {
	Skills      map[string]int `json:"skills"`
	Perk        string         `json:"perk"`
	Armor       string         `json:"armor"`
	Equipment   string         `json:"equipment"`
	Equipment2  string         `json:"equipment2"`
	Throwable   string         `json:"throwable"`
	MeleeID     string         `json:"meleeId,omitempty"`
	PrimaryID   string         `json:"primaryId,omitempty"`
	SecondaryID string         `json:"secondaryId,omitempty"`
	// WeaponMods holds installed blueprint part ids per weapon slot
	// ("primary"/"secondary"). Absent for stock blueprints and for builds
	// saved before the modification screen existed.
	WeaponMods map[string][]string `json:"weaponMods,omitempty"`
	Detection  int                 `json:"detection"`
	HPPercent  int                 `json:"hpPercent"`
	Infamy     bool                `json:"infamy"`
	PerkCards  int                 `json:"perkCards"`
}

// Build is a catalog entry stored on disk and served over the API.
type Build struct {
	ID           string     `json:"id"`
	Name         string     `json:"name"`
	Author       string     `json:"author"`
	Description  string     `json:"description"`
	Style        string     `json:"style"`
	Difficulties []string   `json:"difficulties"`
	Tags         []string   `json:"tags"`
	Weapons      []string   `json:"weapons"`
	Build        BuildState `json:"build"`
	Likes        int        `json:"likes"`
	Views        int        `json:"views"`
	CreatedAt    time.Time  `json:"createdAt"`
}

type Store struct {
	mu    sync.RWMutex
	path  string
	items []Build
}

func NewStore(path string) (*Store, error) {
	s := &Store{path: path}
	if err := s.load(); err != nil {
		return nil, err
	}
	return s, nil
}

func (s *Store) load() error {
	raw, err := os.ReadFile(s.path)
	if errors.Is(err, os.ErrNotExist) {
		s.items = []Build{}
		return nil
	}
	if err != nil {
		return err
	}
	if len(raw) == 0 {
		s.items = []Build{}
		return nil
	}
	var items []Build
	if err := json.Unmarshal(raw, &items); err != nil {
		return err
	}
	if items == nil {
		items = []Build{}
	}
	sort.SliceStable(items, func(i, j int) bool { return items[i].CreatedAt.After(items[j].CreatedAt) })
	s.items = items
	return nil
}

func (s *Store) persistLocked() error {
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

func (s *Store) List() []Build {
	s.mu.RLock()
	defer s.mu.RUnlock()
	items := make([]Build, len(s.items))
	copy(items, s.items)
	return items
}

func (s *Store) Add(b Build) (Build, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.items = append([]Build{b}, s.items...)
	if err := s.persistLocked(); err != nil {
		s.items = s.items[1:]
		return Build{}, err
	}
	return b, nil
}

func (s *Store) Get(id string) (Build, bool) {
	s.mu.RLock()
	defer s.mu.RUnlock()
	for _, b := range s.items {
		if b.ID == id {
			return b, true
		}
	}
	return Build{}, false
}

func (s *Store) Like(id string) (Build, bool) {
	s.mu.Lock()
	defer s.mu.Unlock()
	for i := range s.items {
		if s.items[i].ID == id {
			s.items[i].Likes++
			_ = s.persistLocked()
			return s.items[i], true
		}
	}
	return Build{}, false
}

func (s *Store) View(id string) (Build, bool) {
	s.mu.Lock()
	defer s.mu.Unlock()
	for i := range s.items {
		if s.items[i].ID == id {
			s.items[i].Views++
			_ = s.persistLocked()
			return s.items[i], true
		}
	}
	return Build{}, false
}

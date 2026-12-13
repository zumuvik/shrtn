package main

import (
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"net/http"
	"strings"
	"time"
)

type api struct {
	store *Store
	links *LinkStore
}

func writeJSON(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(v)
}

func writeError(w http.ResponseWriter, status int, message string) {
	writeJSON(w, status, map[string]string{"error": message})
}

func (a *api) list(w http.ResponseWriter, _ *http.Request) {
	writeJSON(w, http.StatusOK, a.store.List())
}

func newID() string {
	var raw [8]byte
	if _, err := rand.Read(raw[:]); err != nil {
		return "b" + hex.EncodeToString([]byte(time.Now().Format(time.RFC3339Nano)))
	}
	return "b" + hex.EncodeToString(raw[:])
}

func trimMax(s string, max int) string {
	s = strings.TrimSpace(s)
	if max <= 0 {
		return ""
	}
	runes := []rune(s)
	if len(runes) > max {
		s = string(runes[:max])
	}
	return s
}

func sanitizeBuild(in BuildState) BuildState {
	out := BuildState{
		Skills:      map[string]int{},
		Perk:        trimMax(in.Perk, 40),
		Armor:       trimMax(in.Armor, 40),
		Equipment:   trimMax(in.Equipment, 40),
		Equipment2:  trimMax(in.Equipment2, 40),
		Throwable:   trimMax(in.Throwable, 40),
		MeleeID:     trimMax(in.MeleeID, 40),
		PrimaryID:   trimMax(in.PrimaryID, 64),
		SecondaryID: trimMax(in.SecondaryID, 64),
		Detection:   in.Detection,
		HPPercent:   in.HPPercent,
		Infamy:      in.Infamy,
		PerkCards:   in.PerkCards,
	}
	if out.Perk == "" {
		out.Perk = "rogue"
	}
	if out.Armor == "" {
		out.Armor = "suit"
	}
	if out.MeleeID == "" {
		out.MeleeID = "weapon"
	}
	// Builds saved before the weapon screen fall back to the stock loadout.
	if out.PrimaryID == "" {
		out.PrimaryID = "amcar"
	}
	if out.SecondaryID == "" {
		out.SecondaryID = "glock_17"
	}
	if out.Detection < 3 || out.Detection > 75 {
		out.Detection = 3
	}
	if out.HPPercent < 0 || out.HPPercent > 100 {
		out.HPPercent = 100
	}
	if out.PerkCards < 1 || out.PerkCards > 9 {
		out.PerkCards = 9
	}
	count := 0
	for id, level := range in.Skills {
		if count >= 200 {
			break
		}
		if level < 0 || level > 2 || strings.TrimSpace(id) == "" || len(id) > 64 {
			continue
		}
		out.Skills[trimMax(id, 64)] = level
		count++
	}
	for slot, parts := range in.WeaponMods {
		if slot != "primary" && slot != "secondary" {
			continue
		}
		clean := make([]string, 0, len(parts))
		for _, part := range parts {
			part = strings.TrimSpace(part)
			if part == "" || len(part) > 64 || len(clean) >= 32 {
				continue
			}
			clean = append(clean, part)
		}
		if len(clean) == 0 {
			continue
		}
		if out.WeaponMods == nil {
			out.WeaponMods = map[string][]string{}
		}
		out.WeaponMods[slot] = clean
	}
	return out
}

func (a *api) create(w http.ResponseWriter, r *http.Request) {
	r.Body = http.MaxBytesReader(w, r.Body, 256<<10)
	decoder := json.NewDecoder(r.Body)
	decoder.DisallowUnknownFields()

	var in Build
	if err := decoder.Decode(&in); err != nil {
		writeError(w, http.StatusBadRequest, "invalid JSON body")
		return
	}

	name := trimMax(in.Name, 80)
	if name == "" {
		writeError(w, http.StatusBadRequest, "name is required")
		return
	}
	style := strings.ToLower(strings.TrimSpace(in.Style))
	if style != "loud" && style != "stealth" {
		style = "loud"
	}

	difficulties := make([]string, 0, 2)
	for _, d := range in.Difficulties {
		d = strings.ToUpper(strings.TrimSpace(d))
		if d != "DW" && d != "DSOD" {
			continue
		}
		if len(difficulties) == 2 {
			break
		}
		duplicate := false
		for _, existing := range difficulties {
			duplicate = duplicate || existing == d
		}
		if !duplicate {
			difficulties = append(difficulties, d)
		}
	}
	if len(difficulties) == 0 {
		difficulties = []string{"DSOD"}
	}

	tags := make([]string, 0, 8)
	for _, tag := range in.Tags {
		tag = trimMax(tag, 24)
		if tag == "" || len(tags) >= 8 {
			continue
		}
		tags = append(tags, tag)
	}
	weapons := make([]string, 0, 6)
	for _, weapon := range in.Weapons {
		weapon = trimMax(weapon, 40)
		if weapon == "" || len(weapons) >= 6 {
			continue
		}
		weapons = append(weapons, weapon)
	}

	build := Build{
		ID:           newID(),
		Name:         name,
		Author:       trimMax(in.Author, 40),
		Description:  trimMax(in.Description, 600),
		Style:        style,
		Difficulties: difficulties,
		Tags:         tags,
		Weapons:      weapons,
		Build:        sanitizeBuild(in.Build),
		CreatedAt:    time.Now().UTC(),
	}
	if build.Author == "" {
		build.Author = "anon"
	}

	created, err := a.store.Add(build)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "failed to persist build")
		return
	}
	writeJSON(w, http.StatusCreated, created)
}

func (a *api) like(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")
	if id == "" {
		writeError(w, http.StatusBadRequest, "missing id")
		return
	}
	build, ok := a.store.Like(id)
	if !ok {
		writeError(w, http.StatusNotFound, "build not found")
		return
	}
	writeJSON(w, http.StatusOK, build)
}

func (a *api) view(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")
	if id == "" {
		writeError(w, http.StatusBadRequest, "missing id")
		return
	}
	build, ok := a.store.View(id)
	if !ok {
		writeError(w, http.StatusNotFound, "build not found")
		return
	}
	writeJSON(w, http.StatusOK, build)
}

// shorten turns a full front-end build code into a small id. Sharing the same
// build twice reuses the id, so repeated copies never grow the store.
func (a *api) shorten(w http.ResponseWriter, r *http.Request) {
	r.Body = http.MaxBytesReader(w, r.Body, 8<<10)
	var in struct {
		Code string `json:"code"`
	}
	decoder := json.NewDecoder(r.Body)
	decoder.DisallowUnknownFields()
	if err := decoder.Decode(&in); err != nil {
		writeError(w, http.StatusBadRequest, "invalid JSON body")
		return
	}
	code := strings.TrimSpace(in.Code)
	if len(code) > linkMaxCodeBytes || !validLinkCode(code) || code == "" {
		writeError(w, http.StatusBadRequest, "invalid build code")
		return
	}
	if a.links == nil {
		writeError(w, http.StatusServiceUnavailable, "short links unavailable")
		return
	}
	id, err := a.links.Put(code)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "failed to persist short link")
		return
	}
	writeJSON(w, http.StatusCreated, map[string]string{"id": id, "path": "/s/" + id})
}

// resolve redirects a short id back to the app with the build in the hash. The
// target is built from a fixed prefix plus the base64url code the store accepted,
// so it can never point off-origin.
func (a *api) resolve(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")
	if a.links == nil || !validLinkID(id) {
		http.NotFound(w, r)
		return
	}
	code, ok := a.links.Get(id)
	if !ok {
		writeError(w, http.StatusNotFound, "short link not found")
		return
	}
	// A short link always points at the same build, so caches may hold it forever.
	w.Header().Set("Cache-Control", "public, max-age=31536000, immutable")
	w.Header().Set("X-Content-Type-Options", "nosniff")
	http.Redirect(w, r, "/#b="+code, http.StatusFound)
}

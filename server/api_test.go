package main

import (
	"encoding/json"
	"strings"
	"testing"
	"unicode/utf8"
)

func TestTrimMaxKeepsCyrillicIntact(t *testing.T) {
	got := trimMax("  Снежок и метательный нож  ", 6)
	want := "Снежок"
	if got != want {
		t.Fatalf("trimMax = %q, want %q", got, want)
	}
	if !utf8.ValidString(got) {
		t.Fatalf("trimMax produced invalid UTF-8: %q", got)
	}
}

func TestTrimMaxDoesNotSplitMultiByteRune(t *testing.T) {
	got := trimMax(strings.Repeat("я", 10), 5)
	if got != strings.Repeat("я", 5) {
		t.Fatalf("trimMax = %q", got)
	}
	if len([]rune(got)) != 5 {
		t.Fatalf("runes = %d, want 5", len([]rune(got)))
	}
}

func TestTrimMaxShortAndEmpty(t *testing.T) {
	if got := trimMax("  anon  ", 40); got != "anon" {
		t.Fatalf("trimMax short = %q", got)
	}
	if got := trimMax("Снежок", 0); got != "" {
		t.Fatalf("trimMax max=0 = %q", got)
	}
}

// The browser sends the full BuildState, including equipment2/perkCards.
// DisallowUnknownFields made the publish endpoint reject that payload.
func TestFrontendPublishPayloadDecodes(t *testing.T) {
	const payload = `{
		"name":"deploy-check",
		"author":"anon",
		"description":"",
		"style":"loud",
		"difficulties":["DSOD"],
		"tags":[],
		"weapons":[],
		"build":{
			"skills":{"mm_basic":2},
			"perk":"rogue",
			"armor":"suit",
			"equipment":"doctor-bag",
			"equipment2":"ammo-bag",
			"throwable":"frag",
			"meleeId":"cqc",
			"primaryId":"ak74",
			"secondaryId":"p226",
			"detection":3,
			"hpPercent":100,
			"infamy":false,
			"perkCards":9
		}
	}`

	decoder := json.NewDecoder(strings.NewReader(payload))
	decoder.DisallowUnknownFields()

	var in Build
	if err := decoder.Decode(&in); err != nil {
		t.Fatalf("frontend payload rejected: %v", err)
	}
	if in.Build.Equipment2 != "ammo-bag" || in.Build.PerkCards != 9 {
		t.Fatalf("new fields lost: %+v", in.Build)
	}
	if in.Build.MeleeID != "cqc" {
		t.Fatalf("meleeId lost: %+v", in.Build)
	}
	if in.Build.PrimaryID != "ak74" || in.Build.SecondaryID != "p226" {
		t.Fatalf("weapon ids lost: %+v", in.Build)
	}

	out := sanitizeBuild(in.Build)
	if out.Equipment2 != "ammo-bag" || out.PerkCards != 9 || out.MeleeID != "cqc" {
		t.Fatalf("sanitizeBuild dropped new fields: %+v", out)
	}
	if out.PrimaryID != "ak74" || out.SecondaryID != "p226" {
		t.Fatalf("sanitizeBuild dropped weapon ids: %+v", out)
	}
}

// Older builds.json records have no meleeId; saving them must not fail and the
// API normalizes the empty value to the default melee weapon.
func TestSanitizeBuildDefaultsMelee(t *testing.T) {
	out := sanitizeBuild(BuildState{Perk: "rogue", Armor: "suit"})
	if out.MeleeID != "weapon" {
		t.Fatalf("melee default = %q, want weapon", out.MeleeID)
	}
	out = sanitizeBuild(BuildState{MeleeID: "  "})
	if out.MeleeID != "weapon" {
		t.Fatalf("blank melee = %q, want weapon", out.MeleeID)
	}
	out = sanitizeBuild(BuildState{MeleeID: "cqc"})
	if out.MeleeID != "cqc" {
		t.Fatalf("valid melee = %q, want cqc", out.MeleeID)
	}
}

// Older builds.json records have no weapon ids; saving them must not fail and
// the API normalizes empty slots to the stock primary/secondary.
func TestSanitizeBuildDefaultsWeapons(t *testing.T) {
	out := sanitizeBuild(BuildState{Perk: "rogue", Armor: "suit"})
	if out.PrimaryID != "amcar" || out.SecondaryID != "glock_17" {
		t.Fatalf("weapon defaults = %q/%q, want amcar/glock_17", out.PrimaryID, out.SecondaryID)
	}
	out = sanitizeBuild(BuildState{PrimaryID: "  ", SecondaryID: " "})
	if out.PrimaryID != "amcar" || out.SecondaryID != "glock_17" {
		t.Fatalf("blank weapons = %q/%q, want defaults", out.PrimaryID, out.SecondaryID)
	}
	out = sanitizeBuild(BuildState{PrimaryID: "ak74", SecondaryID: "saw_secondary"})
	if out.PrimaryID != "ak74" || out.SecondaryID != "saw_secondary" {
		t.Fatalf("valid weapons = %q/%q", out.PrimaryID, out.SecondaryID)
	}
}

// Builds published from the weapon screen carry installed mod part ids per
// slot; the API must keep them and drop junk slots/entries.
func TestSanitizeBuildWeaponMods(t *testing.T) {
	out := sanitizeBuild(BuildState{
		WeaponMods: map[string][]string{
			"primary":   {"wpn_fps_upg_ass_m4_m_quad", "  ", strings.Repeat("x", 65)},
			"secondary": {},
			"melee":     {"wpn_fps_mel_bayonet"},
		},
	})
	if len(out.WeaponMods["primary"]) != 1 || out.WeaponMods["primary"][0] != "wpn_fps_upg_ass_m4_m_quad" {
		t.Fatalf("primary mods = %v", out.WeaponMods["primary"])
	}
	if _, ok := out.WeaponMods["secondary"]; ok {
		t.Fatalf("empty slot kept: %v", out.WeaponMods)
	}
	if _, ok := out.WeaponMods["melee"]; ok {
		t.Fatalf("unknown slot kept: %v", out.WeaponMods)
	}

	// A stock build stores no weaponMods at all.
	stock := sanitizeBuild(BuildState{})
	if stock.WeaponMods != nil {
		t.Fatalf("stock build has weaponMods: %v", stock.WeaponMods)
	}

	const payload = `{"build":{"skills":{},"perk":"rogue","armor":"suit","equipment":"doctor-bag","equipment2":"","throwable":"frag","detection":3,"hpPercent":100,"infamy":false,"perkCards":9,"weaponMods":{"primary":["wpn_fps_upg_ass_m4_m_quad"]}}}`
	decoder := json.NewDecoder(strings.NewReader(payload))
	decoder.DisallowUnknownFields()
	var in struct {
		Build BuildState `json:"build"`
	}
	if err := decoder.Decode(&in); err != nil {
		t.Fatalf("payload with weaponMods rejected: %v", err)
	}
	if len(in.Build.WeaponMods["primary"]) != 1 {
		t.Fatalf("weaponMods lost on decode: %+v", in.Build)
	}

	raw, err := json.Marshal(sanitizeBuild(in.Build))
	if err != nil {
		t.Fatalf("marshal: %v", err)
	}
	if !strings.Contains(string(raw), `"weaponMods"`) {
		t.Fatalf("weaponMods missing from JSON: %s", raw)
	}
	if strings.Contains(string(raw), `"weaponMods":null`) {
		t.Fatalf("stock build serializes weaponMods:null: %s", raw)
	}
}

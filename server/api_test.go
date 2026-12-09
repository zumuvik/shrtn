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

	out := sanitizeBuild(in.Build)
	if out.Equipment2 != "ammo-bag" || out.PerkCards != 9 || out.MeleeID != "cqc" {
		t.Fatalf("sanitizeBuild dropped new fields: %+v", out)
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

package main

import (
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

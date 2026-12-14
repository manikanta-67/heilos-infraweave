package engine

import (
	"encoding/json"
	"os"
	"path/filepath"
	"testing"
	"time"
)

func TestScoringFixture(t *testing.T) {
	fixturePath := filepath.Join("..", "..", "..", "data", "test-fixtures.json")
	data, err := os.ReadFile(fixturePath)
	if err != nil {
		t.Fatalf("read shared fixture: %v", err)
	}
	var fixture struct {
		ReferenceTime string `json:"referenceTime"`
		Report        Report `json:"report"`
		Expected      struct {
			Score          int    `json:"score"`
			Classification string `json:"classification"`
		} `json:"expected"`
	}
	if err := json.Unmarshal(data, &fixture); err != nil {
		t.Fatalf("decode shared fixture: %v", err)
	}
	reference, err := time.Parse(time.RFC3339, fixture.ReferenceTime)
	if err != nil {
		t.Fatalf("parse fixture reference: %v", err)
	}
	result := ScoreReport(fixture.Report, reference, nil)
	if result.Score != fixture.Expected.Score || result.Classification != fixture.Expected.Classification {
		t.Fatalf("expected %d/%s, got %+v", fixture.Expected.Score, fixture.Expected.Classification, result)
	}
	var max float64
	for _, factor := range result.Factors {
		max += factor.Maximum
	}
	if max != 100 {
		t.Fatalf("expected 100 model points, got %v", max)
	}
}

func TestPriorityBoundaries(t *testing.T) {
	if got := ScoreReport(Report{Severity: 1, Status: "Resolved"}, time.Now(), nil); got.Classification != "Low" {
		t.Fatalf("expected Low, got %+v", got)
	}
}

func TestHaversineIdentity(t *testing.T) {
	if got := HaversineKM(17.385, 78.4867, 17.385, 78.4867); got != 0 {
		t.Fatalf("expected 0 km, got %f", got)
	}
}

func TestClassificationAmbiguity(t *testing.T) {
	result := Classify("pothole with garbage near a drain")
	if !result.Ambiguous || len(result.Candidates) < 2 {
		t.Fatalf("expected multiple candidates, got %+v", result)
	}
}

func TestTextSimilarity(t *testing.T) {
	if TextSimilarity("broken drain near school", "broken drain beside school") <= 0 {
		t.Fatal("expected positive similarity")
	}
}

func TestDuplicatePairsAreSuggestions(t *testing.T) {
	lat1, lng1 := 17.385, 78.4867
	lat2, lng2 := 17.3851, 78.4868
	rows := []Report{
		{ID: "A", Category: "Potholes", Ward: "Ward 1", Description: "large pothole near school", Lat: &lat1, Lng: &lng1},
		{ID: "B", Category: "Potholes", Ward: "Ward 1", Description: "pothole beside school", Lat: &lat2, Lng: &lng2},
	}
	candidates := DuplicatePairs(rows)
	if len(candidates) != 1 || candidates[0].FirstID != "A" || candidates[0].SecondID != "B" {
		t.Fatalf("expected one advisory duplicate pair, got %+v", candidates)
	}
	if rows[0].ID != "A" || rows[1].ID != "B" {
		t.Fatal("duplicate detection must not mutate or merge reports")
	}
}

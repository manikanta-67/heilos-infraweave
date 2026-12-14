package engine

import "strings"

var classificationRules = map[string][]string{
	"Potholes":             {"pothole", "potholes", "road hole", "గుంత", "गड्ढा"},
	"Road damage":          {"road damage", "broken road", "cracked road", "రోడ్డు దెబ్బ", "टूटी सड़क"},
	"Garbage accumulation": {"garbage", "trash", "waste pile", "చెత్త", "कचरा"},
	"Drainage problems":    {"drain", "drainage", "blocked sewer", "కాలువ", "नाली"},
	"Water leakage":        {"water leak", "leaking pipe", "నీటి లీక్", "पानी का रिसाव"},
	"Flooding":             {"flood", "waterlogging", "ముంపు", "जलभराव"},
	"Broken streetlights":  {"streetlight", "street light", "వీధి దీప", "स्ट्रीट लाइट"},
	"Damaged footpaths":    {"footpath", "sidewalk", "ఫుట్‌పాత్", "फुटपाथ"},
}

type ClassificationCandidate struct {
	Category   string   `json:"category"`
	Matches    []string `json:"matches"`
	MatchCount int      `json:"matchCount"`
}
type Classification struct {
	Candidates []ClassificationCandidate `json:"candidates"`
	Ambiguous  bool                      `json:"ambiguous"`
	Primary    string                    `json:"primary"`
}

func Classify(text string) Classification {
	lower := strings.ToLower(text)
	result := Classification{Primary: "General infrastructure"}
	for category, phrases := range classificationRules {
		candidate := ClassificationCandidate{Category: category}
		for _, phrase := range phrases {
			if strings.Contains(lower, strings.ToLower(phrase)) {
				candidate.Matches = append(candidate.Matches, phrase)
			}
		}
		candidate.MatchCount = len(candidate.Matches)
		if candidate.MatchCount > 0 {
			result.Candidates = append(result.Candidates, candidate)
		}
	}
	for i := 0; i < len(result.Candidates); i++ {
		for j := i + 1; j < len(result.Candidates); j++ {
			if result.Candidates[j].MatchCount > result.Candidates[i].MatchCount {
				result.Candidates[i], result.Candidates[j] = result.Candidates[j], result.Candidates[i]
			}
		}
	}
	if len(result.Candidates) > 0 {
		result.Primary = result.Candidates[0].Category
	}
	result.Ambiguous = len(result.Candidates) > 1
	return result
}

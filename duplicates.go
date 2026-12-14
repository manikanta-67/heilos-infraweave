package engine

import "strings"

type DuplicateCandidate struct {
	FirstID        string   `json:"firstId"`
	SecondID       string   `json:"secondId"`
	Probability    float64  `json:"probability"`
	DistanceKM     *float64 `json:"distanceKm,omitempty"`
	TextSimilarity float64  `json:"textSimilarity"`
	SameCategory   bool     `json:"sameCategory"`
	SameArea       bool     `json:"sameArea"`
}

func DuplicatePairs(reports []Report) []DuplicateCandidate {
	results := make([]DuplicateCandidate, 0)
	for i := 0; i < len(reports); i++ {
		for j := i + 1; j < len(reports); j++ {
			a, b := reports[i], reports[j]
			sameCategory := a.Category == b.Category
			sameArea := (a.Ward != "" && b.Ward != "" && strings.EqualFold(a.Ward, b.Ward)) ||
				(a.Neighborhood != "" && b.Neighborhood != "" && strings.EqualFold(a.Neighborhood, b.Neighborhood))
			var distance *float64
			proximity := sameArea
			if a.Lat != nil && a.Lng != nil && b.Lat != nil && b.Lng != nil {
				value := HaversineKM(*a.Lat, *a.Lng, *b.Lat, *b.Lng)
				distance = &value
				proximity = value <= 0.5
			}
			similarity := TextSimilarity(a.Description, b.Description)
			probability := 0.0
			if sameCategory {
				probability += 0.4
			}
			if proximity {
				probability += 0.35
			}
			probability += similarity * 0.25
			geographicCandidate := distance != nil && *distance <= 2
			if probability >= 0.45 && ((distance == nil && (sameArea || similarity >= 0.35)) || (distance != nil && (geographicCandidate || similarity >= 0.4))) {
				results = append(results, DuplicateCandidate{FirstID: a.ID, SecondID: b.ID, Probability: probability, DistanceKM: distance, TextSimilarity: similarity, SameCategory: sameCategory, SameArea: sameArea})
			}
		}
	}
	return results
}

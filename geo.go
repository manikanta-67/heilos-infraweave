package engine

import (
	"math"
	"strings"
)

func HaversineKM(lat1, lon1, lat2, lon2 float64) float64 {
	rad := func(degrees float64) float64 { return degrees * math.Pi / 180 }
	dLat, dLon := rad(lat2-lat1), rad(lon2-lon1)
	a := math.Pow(math.Sin(dLat/2), 2) + math.Cos(rad(lat1))*math.Cos(rad(lat2))*math.Pow(math.Sin(dLon/2), 2)
	return 6371 * 2 * math.Atan2(math.Sqrt(a), math.Sqrt(math.Max(0, 1-a)))
}

func TextSimilarity(a, b string) float64 {
	words := func(value string) map[string]bool {
		result := map[string]bool{}
		for _, token := range strings.Fields(strings.ToLower(value)) {
			token = strings.Trim(token, ".,!?;:()[]{}\"'`~@#$%^&*+=|\\/<>_-")
			if len([]rune(token)) > 2 {
				result[token] = true
			}
		}
		return result
	}
	A, B := words(a), words(b)
	if len(A) == 0 || len(B) == 0 {
		return 0
	}
	intersection := 0
	for token := range A {
		if B[token] {
			intersection++
		}
	}
	return float64(intersection) / float64(len(A)+len(B)-intersection)
}

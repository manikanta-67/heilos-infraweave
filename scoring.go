package engine

import (
	"math"
	"time"
)

type Factor struct {
	Name    string  `json:"name"`
	Points  float64 `json:"points"`
	Maximum float64 `json:"maximum"`
	Detail  string  `json:"detail"`
}

type Priority struct {
	Score          int      `json:"score"`
	Classification string   `json:"classification"`
	Factors        []Factor `json:"factors"`
}

func clamp(value, minimum, maximum float64) float64 {
	return math.Min(maximum, math.Max(minimum, value))
}

func ScoreReport(report Report, reference time.Time, recurrence *int) Priority {
	ageDays := math.Max(0, reference.Sub(report.CreatedAt).Hours()/24)
	severity := clamp(report.Severity, 1, 5)
	if report.Severity == 0 {
		severity = 1
	}
	repeatCount := report.RecurrenceCount
	if recurrence != nil {
		repeatCount = *recurrence
	}
	if repeatCount < 0 {
		repeatCount = 0
	}
	stage := map[string]float64{"Reported": 5, "Under Review": 4, "Assigned": 3, "In Progress": 2, "Awaiting Verification": 1, "Resolved": 0}
	stagePoints, ok := stage[report.Status]
	if !ok {
		stagePoints = 5
	}
	factors := []Factor{
		{Name: "Severity", Points: severity * 3, Maximum: 15, Detail: "Severity contribution."},
		{Name: "Public safety", Points: clamp(report.Impact.Safety, 0, 20), Maximum: 20, Detail: "Recorded safety impact."},
		{Name: "Health", Points: clamp(report.Impact.Health, 0, 15), Maximum: 15, Detail: "Recorded health impact."},
		{Name: "Accessibility", Points: clamp(report.Impact.Accessibility, 0, 10), Maximum: 10, Detail: "Recorded accessibility impact."},
		{Name: "Environment", Points: clamp(report.Impact.Environment, 0, 10), Maximum: 10, Detail: "Recorded environmental impact."},
		{Name: "Affected population", Points: math.Min(10, math.Max(0, report.AffectedPopulation)/1000*10), Maximum: 10, Detail: "Population contribution; capped at 1,000."},
		{Name: "Recurring incidents", Points: math.Min(10, float64(repeatCount)*2), Maximum: 10, Detail: "Related prior incident contribution."},
		{Name: "Issue age", Points: math.Min(5, ageDays/30), Maximum: 5, Detail: "Time since report; capped at 150 days."},
		{Name: "Workflow state", Points: stagePoints, Maximum: 5, Detail: "Current workflow contribution."},
	}
	var sum float64
	for _, factor := range factors {
		sum += factor.Points
	}
	score := int(math.Round(clamp(sum, 0, 100)))
	classification := "Low"
	if score >= 80 {
		classification = "Critical"
	} else if score >= 65 {
		classification = "High"
	} else if score >= 40 {
		classification = "Medium"
	}
	return Priority{Score: score, Classification: classification, Factors: factors}
}

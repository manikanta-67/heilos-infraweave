package engine

import "time"

type Impact struct {
	Safety        float64 `json:"safety"`
	Health        float64 `json:"health"`
	Accessibility float64 `json:"accessibility"`
	Environment   float64 `json:"environment"`
}

type Report struct {
	ID                 string    `json:"id"`
	Title              string    `json:"title"`
	Description        string    `json:"description"`
	Category           string    `json:"category"`
	Severity           float64   `json:"severity"`
	Impact             Impact    `json:"impact"`
	AffectedPopulation float64   `json:"affectedPopulation"`
	Ward               string    `json:"ward"`
	Neighborhood       string    `json:"neighborhood"`
	Lat                *float64  `json:"lat"`
	Lng                *float64  `json:"lng"`
	Status             string    `json:"status"`
	CreatedAt          time.Time `json:"createdAt"`
	RecurrenceCount    int       `json:"recurrenceCount"`
	DepartmentID       string    `json:"departmentId"`
}

type Department struct {
	ID   string `json:"id"`
	Name string `json:"name"`
}

type WorkOrder struct {
	ID         string `json:"id"`
	Status     string `json:"status"`
	TargetDate string `json:"targetDate"`
}

type Workspace struct {
	App           string       `json:"app"`
	SchemaVersion int          `json:"schemaVersion"`
	Reports       []Report     `json:"reports"`
	Assets        []any        `json:"assets"`
	Departments   []Department `json:"departments"`
	WorkOrders    []WorkOrder  `json:"workOrders"`
}

package main

import (
	"bytes"
	"crypto/sha256"
	"encoding/csv"
	"encoding/hex"
	"encoding/json"
	"errors"
	"flag"
	"fmt"
	"os"
	"sort"
	"time"

	"civicgrid.local/go-tools/internal/engine"
)

func readWorkspace(path string) (engine.Workspace, error) {
	data, err := os.ReadFile(path)
	if err != nil {
		return engine.Workspace{}, err
	}
	var workspace engine.Workspace
	if err := json.Unmarshal(data, &workspace); err != nil {
		return workspace, err
	}
	if workspace.App != "HEILOS InfraWeave" || workspace.SchemaVersion != 1 {
		return workspace, errors.New("unsupported HEILOS InfraWeave workspace schema")
	}
	if workspace.Reports == nil || workspace.Assets == nil || workspace.Departments == nil || workspace.WorkOrders == nil {
		return workspace, errors.New("workspace must contain reports, assets, departments, and workOrders arrays")
	}
	for index, report := range workspace.Reports {
		if report.ID == "" || report.Title == "" || report.Description == "" || report.Category == "" || report.Status == "" {
			return workspace, fmt.Errorf("reports[%d] is missing required fields", index)
		}
		if report.Severity < 1 || report.Severity > 5 {
			return workspace, fmt.Errorf("reports[%d].severity must be between 1 and 5", index)
		}
	}
	return workspace, nil
}

func emit(value any) {
	encoder := json.NewEncoder(os.Stdout)
	encoder.SetIndent("", "  ")
	_ = encoder.Encode(value)
}

func main() {
	if len(os.Args) < 2 {
		fmt.Fprintln(os.Stderr, "usage: civicgrid <validate|summary|score|classify|csv|duplicates|transform|integrity> [flags]")
		os.Exit(2)
	}
	command := os.Args[1]
	fs := flag.NewFlagSet(command, flag.ExitOnError)
	input := fs.String("input", "", "workspace JSON file")
	output := fs.String("output", "reports.csv", "output path for CSV or transformed JSON")
	text := fs.String("text", "", "description to classify")
	reference := fs.String("reference-time", time.Now().UTC().Format(time.RFC3339), "reference timestamp for scoring")
	_ = fs.Parse(os.Args[2:])
	ref, err := time.Parse(time.RFC3339, *reference)
	if err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(2)
	}
	if command == "classify" {
		emit(engine.Classify(*text))
		return
	}
	if *input == "" {
		fmt.Fprintln(os.Stderr, "--input is required")
		os.Exit(2)
	}
	raw, err := os.ReadFile(*input)
	if err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
	workspace, err := readWorkspace(*input)
	if err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
	switch command {
	case "validate":
		emit(map[string]any{"valid": true, "reports": len(workspace.Reports), "assets": len(workspace.Assets), "departments": len(workspace.Departments), "workOrders": len(workspace.WorkOrders)})
	case "score":
		results := make([]map[string]any, 0, len(workspace.Reports))
		for _, report := range workspace.Reports {
			results = append(results, map[string]any{"id": report.ID, "priority": engine.ScoreReport(report, ref, nil)})
		}
		emit(results)
	case "summary":
		categoryCounts, wardCounts := map[string]int{}, map[string]int{}
		open, resolved := 0, 0
		for _, report := range workspace.Reports {
			categoryCounts[report.Category]++
			ward := report.Ward
			if ward == "" {
				ward = "Not specified"
			}
			wardCounts[ward]++
			if report.Status == "Resolved" {
				resolved++
			} else {
				open++
			}
		}
		emit(map[string]any{"reportCount": len(workspace.Reports), "open": open, "resolved": resolved, "categories": categoryCounts, "wards": wardCounts})
	case "duplicates":
		emit(engine.DuplicatePairs(workspace.Reports))
	case "csv":
		file, err := os.Create(*output)
		if err != nil {
			fmt.Fprintln(os.Stderr, err)
			os.Exit(1)
		}
		defer file.Close()
		writer := csv.NewWriter(file)
		_ = writer.Write([]string{"id", "title", "description", "category", "severity", "ward", "neighborhood", "status", "createdAt"})
		for _, report := range workspace.Reports {
			_ = writer.Write([]string{report.ID, report.Title, report.Description, report.Category, fmt.Sprint(report.Severity), report.Ward, report.Neighborhood, report.Status, report.CreatedAt.Format(time.RFC3339)})
		}
		writer.Flush()
		if err := writer.Error(); err != nil {
			fmt.Fprintln(os.Stderr, err)
			os.Exit(1)
		}
		emit(map[string]any{"written": *output, "rows": len(workspace.Reports)})
	case "transform":
		var prettyBuffer bytes.Buffer
		if err := json.Indent(&prettyBuffer, raw, "", "  "); err != nil {
			fmt.Fprintln(os.Stderr, err)
			os.Exit(1)
		}
		pretty := prettyBuffer.Bytes()
		if err := os.WriteFile(*output, append(pretty, '\n'), 0600); err != nil {
			fmt.Fprintln(os.Stderr, err)
			os.Exit(1)
		}
		emit(map[string]any{"written": *output, "bytes": len(pretty)})
	case "integrity":
		digest := sha256.Sum256(raw)
		categorySet := make([]string, 0)
		seen := map[string]bool{}
		for _, report := range workspace.Reports {
			if !seen[report.Category] {
				seen[report.Category] = true
				categorySet = append(categorySet, report.Category)
			}
		}
		sort.Strings(categorySet)
		emit(map[string]any{"sha256": hex.EncodeToString(digest[:]), "bytes": len(raw), "reportCount": len(workspace.Reports), "categories": categorySet})
	default:
		fmt.Fprintln(os.Stderr, "unknown command:", command)
		os.Exit(2)
	}
}

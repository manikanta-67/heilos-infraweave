//! Cross-language parity implementation of the 100-point priority formula.
use chrono::{DateTime, Utc};
use serde::Serialize;
use serde_json::Value;

#[derive(Debug, Clone, Serialize)]
pub struct Factor {
    pub name: String,
    pub points: f64,
    pub maximum: f64,
    pub detail: String,
}

#[derive(Debug, Clone, Serialize)]
pub struct Priority {
    pub score: u32,
    pub classification: String,
    pub factors: Vec<Factor>,
}

fn number(value: Option<&Value>) -> f64 {
    value.and_then(Value::as_f64).unwrap_or(0.0)
}
fn clamp(value: f64, min: f64, max: f64) -> f64 { value.max(min).min(max) }

pub fn score_report(report: &Value, reference: DateTime<Utc>, recurrence_override: Option<i64>) -> Result<Priority, String> {
    let created_text = report.get("createdAt").and_then(Value::as_str).ok_or("report.createdAt is required")?;
    let created = DateTime::parse_from_rfc3339(created_text).map_err(|err| format!("invalid createdAt: {err}"))?.with_timezone(&Utc);
    let age_days = (reference - created).num_seconds().max(0) as f64 / 86_400.0;
    let severity = clamp(number(report.get("severity")), 1.0, 5.0);
    let impact = report.get("impact");
    let recurrence = recurrence_override.unwrap_or_else(|| report.get("recurrenceCount").and_then(Value::as_i64).unwrap_or(0)).max(0);
    let population = number(report.get("affectedPopulation")).max(0.0);
    let status = report.get("status").and_then(Value::as_str).unwrap_or("Reported");
    let workflow = match status { "Reported" => 5.0, "Under Review" => 4.0, "Assigned" => 3.0, "In Progress" => 2.0, "Awaiting Verification" => 1.0, "Resolved" => 0.0, _ => 5.0 };
    let factors = vec![
        Factor { name:"Severity".into(), points:severity * 3.0, maximum:15.0, detail:"Severity contribution.".into() },
        Factor { name:"Public safety".into(), points:clamp(number(impact.and_then(|v|v.get("safety"))),0.0,20.0), maximum:20.0, detail:"Recorded safety impact.".into() },
        Factor { name:"Health".into(), points:clamp(number(impact.and_then(|v|v.get("health"))),0.0,15.0), maximum:15.0, detail:"Recorded health impact.".into() },
        Factor { name:"Accessibility".into(), points:clamp(number(impact.and_then(|v|v.get("accessibility"))),0.0,10.0), maximum:10.0, detail:"Recorded accessibility impact.".into() },
        Factor { name:"Environment".into(), points:clamp(number(impact.and_then(|v|v.get("environment"))),0.0,10.0), maximum:10.0, detail:"Recorded environmental impact.".into() },
        Factor { name:"Affected population".into(), points:(population / 1000.0 * 10.0).min(10.0), maximum:10.0, detail:"Population contribution; capped at 1,000.".into() },
        Factor { name:"Recurring incidents".into(), points:((recurrence as f64) * 2.0).min(10.0), maximum:10.0, detail:"Related prior incident contribution.".into() },
        Factor { name:"Issue age".into(), points:(age_days / 30.0).min(5.0), maximum:5.0, detail:"Time since report; capped at 150 days.".into() },
        Factor { name:"Workflow state".into(), points:workflow, maximum:5.0, detail:"Current workflow contribution.".into() },
    ];
    let total: f64 = factors.iter().map(|item| item.points).sum();
    let score = clamp(total.round(), 0.0, 100.0) as u32;
    let classification = if score >= 80 { "Critical" } else if score >= 65 { "High" } else if score >= 40 { "Medium" } else { "Low" };
    Ok(Priority { score, classification:classification.into(), factors })
}

#[cfg(test)]
mod tests {
    use super::*;
    use chrono::DateTime;
    use serde_json::json;

    #[test]
    fn shared_fixture_scoring_matches_json_contract() {
        let fixture: Value = serde_json::from_str(include_str!("../../data/test-fixtures.json")).unwrap();
        let report = &fixture["report"];
        let reference_text = fixture["referenceTime"].as_str().unwrap();
        let reference = DateTime::parse_from_rfc3339(reference_text).unwrap().with_timezone(&chrono::Utc);
        let result = score_report(report, reference, None).unwrap();
        assert_eq!(result.score, fixture["expected"]["score"].as_u64().unwrap() as u32);
        assert_eq!(result.classification, fixture["expected"]["classification"].as_str().unwrap());
        assert_eq!(result.factors.iter().map(|f|f.maximum as u32).sum::<u32>(),100);
    }

    #[test]
    fn priority_boundaries_are_defined() {
        let low = json!({"severity":1,"impact":{},"affectedPopulation":0,"status":"Resolved","createdAt":"2026-01-01T00:00:00Z"});
        let reference = DateTime::parse_from_rfc3339("2026-01-01T00:00:00Z").unwrap().with_timezone(&chrono::Utc);
        assert_eq!(score_report(&low, reference, Some(0)).unwrap().classification, "Low");
    }
}

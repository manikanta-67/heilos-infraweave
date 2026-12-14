//! Transparent multi-match keyword classification.
use serde::Serialize;

const RULES: &[(&str, &[&str])] = &[
    ("Potholes", &["pothole", "potholes", "road hole", "గుంత", "గుంతలు", "सड़क का गड्ढा", "गड्ढा"]),
    ("Road damage", &["road damage", "broken road", "cracked road", "రోడ్డు దెబ్బ", "टूटी सड़क"]),
    ("Garbage accumulation", &["garbage", "trash", "waste pile", "చెత్త", "कचरा"]),
    ("Drainage problems", &["drain", "drainage", "blocked sewer", "కాలువ", "नाली"]),
    ("Water leakage", &["water leak", "leaking pipe", "నీటి లీక్", "पानी का रिसाव"]),
    ("Flooding", &["flood", "waterlogging", "ముంపు", "जलभराव"]),
    ("Broken streetlights", &["streetlight", "street light", "వీధి దీప", "स्ट्रीट लाइट"]),
    ("Damaged footpaths", &["footpath", "sidewalk", "ఫుట్‌పాత్", "फुटपाथ"]),
];

#[derive(Debug, Clone, Serialize)]
pub struct Candidate { pub category: String, pub matches: Vec<String>, pub match_count: usize }
#[derive(Debug, Clone, Serialize)]
pub struct Classification { pub candidates: Vec<Candidate>, pub ambiguous: bool, pub primary: String }

pub fn classify(text: &str) -> Classification {
    let normalized = text.to_lowercase();
    let mut candidates = Vec::new();
    for (category, phrases) in RULES {
        let matches: Vec<String> = phrases.iter().filter(|phrase| normalized.contains(**phrase)).map(|s|s.to_string()).collect();
        if !matches.is_empty() { candidates.push(Candidate { category:(*category).into(), match_count:matches.len(), matches }); }
    }
    candidates.sort_by(|a,b| b.match_count.cmp(&a.match_count));
    let primary = candidates.first().map(|c|c.category.clone()).unwrap_or_else(||"General infrastructure".into());
    Classification { ambiguous:candidates.len()>1, candidates, primary }
}

#[cfg(test)]
mod tests { use super::*; #[test] fn preserves_ambiguous_results(){let r=classify("pothole and garbage near a drain");assert!(r.ambiguous);assert!(r.candidates.len()>=2);} }

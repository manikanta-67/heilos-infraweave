//! Token Jaccard similarity for local duplicate-candidate suggestions.
use std::collections::HashSet;
fn tokens(value:&str)->HashSet<String>{value.to_lowercase().split_whitespace().map(|s|s.trim_matches(|c:char|!c.is_alphanumeric())).filter(|s|s.chars().count()>2).map(String::from).collect()}
pub fn jaccard_similarity(a:&str,b:&str)->f64{
    let left=tokens(a);let right=tokens(b);if left.is_empty()||right.is_empty(){return 0.0;}
    let intersection=left.intersection(&right).count();let union=left.len()+right.len()-intersection;
    intersection as f64/union as f64
}
#[cfg(test)] mod tests{use super::*;#[test]fn similar_text_has_positive_score(){assert!(jaccard_similarity("broken drain near school","broken drain beside school")>0.0);}}

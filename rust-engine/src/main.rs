use civicgrid_engine::{classifier,scoring,validate_workspace,parse_reference_time};
use serde_json::{json,Value};
use std::{env,fs,io::{self,Read},process};

fn read_input(path:Option<&String>)->Result<Value,String>{let mut source=String::new();if let Some(p)=path{source=fs::read_to_string(p).map_err(|e|e.to_string())?;}else{io::stdin().read_to_string(&mut source).map_err(|e|e.to_string())?;}serde_json::from_str(&source).map_err(|e|e.to_string())}
fn main(){if let Err(error)=run(){eprintln!("{error}");process::exit(1);}}
fn run()->Result<(),String>{
 let args:Vec<String>=env::args().collect();let command=args.get(1).map(String::as_str).unwrap_or("help");
 if command=="classify"{let text=args.get(2).map(String::as_str).unwrap_or("");println!("{}",serde_json::to_string_pretty(&classifier::classify(text)).map_err(|e|e.to_string())?);return Ok(());}
 let path=args.get(2);let data=read_input(path)?;
 match command{
  "validate"=>{validate_workspace(&data)?;println!("{{\"valid\":true}}");},
  "score"=>{let reference=args.get(3).map(String::as_str).unwrap_or("2026-12-14T12:00:00Z");let time=parse_reference_time(reference)?;let reports=data.get("reports").and_then(Value::as_array).ok_or("workspace.reports must be an array")?;let mut results=Vec::new();for report in reports{results.push(json!({"id":report.get("id"),"priority":scoring::score_report(report,time.clone(),None)?}));}println!("{}",serde_json::to_string_pretty(&results).map_err(|e|e.to_string())?);},
  "summary"=>{let reports=data.get("reports").and_then(Value::as_array).ok_or("workspace.reports must be an array")?;let mut by_category=std::collections::BTreeMap::<String,usize>::new();for report in reports{let category=report.get("category").and_then(Value::as_str).unwrap_or("Unspecified");*by_category.entry(category.to_string()).or_default()+=1;}println!("{}",serde_json::to_string_pretty(&json!({"reportCount":reports.len(),"categories":by_category})).map_err(|e|e.to_string())?);},
  _=>return Err("usage: civicgrid-rs <validate|summary|score|classify> [workspace.json]".into())
 }
 Ok(())
}

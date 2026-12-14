"""Explainable keyword classification for English, Hindi and Telugu text."""
from __future__ import annotations
import re
import unicodedata

RULES: dict[str, tuple[str, ...]] = {
    "Potholes": ("pothole", "potholes", "road hole", "గుంత", "గుంతలు", "सड़क का गड्ढा", "गड्ढा", "गड्ढे"),
    "Road damage": ("road damage", "broken road", "cracked road", "damaged road", "రోడ్డు దెబ్బ", "రోడ్డు పాడై", "सड़क क्षतिग्रस्त", "टूटी सड़क"),
    "Garbage accumulation": ("garbage", "trash", "waste pile", "rubbish", "చెత్త", "కుప్ప", "कचरा", "कूड़ा"),
    "Drainage problems": ("drain", "drainage", "blocked sewer", "sewage", "కాలువ", "డ్రైనేజీ", "नाली", "जल निकासी"),
    "Water leakage": ("water leak", "leaking pipe", "pipe burst", "నీటి లీక్", "నీరు కార", "पानी का रिसाव", "पाइप लीक"),
    "Flooding": ("flood", "waterlogging", "water logging", "ముంపు", "నీరు నిలిచ", "जलभराव", "बाढ़"),
    "Broken streetlights": ("streetlight", "street light", "lamp post", "dark road", "వీధి దీప", "లైట్ పనిచేయ", "स्ट्रीट लाइट", "बत्ती खराब"),
    "Damaged footpaths": ("footpath", "sidewalk", "pavement", "వాకింగ్ మార్గం", "ఫుట్‌పాత్", "फुटपाथ", "फुटपाथ टूटा"),
    "Accessibility obstacles": ("wheelchair", "accessible", "accessibility", "ramp blocked", "వీల్‌చైర్", "అందుబాటు", "दिव्यांग", "व्हीलचेयर"),
    "Fallen trees": ("fallen tree", "tree fallen", "uprooted tree", "చెట్టు పడ", "చెట్లు పడ", "पेड़ गिरा", "गिरा हुआ पेड़"),
    "Damaged public property": ("public property", "bench broken", "park equipment", "పబ్లిక్ ఆస్తి", "పార్క్ పరికరం", "सार्वजनिक संपत्ति"),
    "Traffic signal failures": ("traffic signal", "signal not working", "traffic light", "ట్రాఫిక్ సిగ్నల్", "సిగ్నల్ పనిచేయ", "ट्रैफिक सिग्नल", "लाइट खराब"),
    "Public toilet maintenance": ("public toilet", "restroom", "toilet maintenance", "పబ్లిక్ టాయిలెట్", "మరుగుదొడ్డి", "सार्वजनिक शौचालय", "सार्वजनिक टॉयलेट"),
}


def normalize_text(text: str) -> str:
    text = unicodedata.normalize("NFKC", str(text or "")).lower()
    text = re.sub(r"[.,!?;:()[\]{}\"'`~@#$%^&*+=|\\/<>_-]", " ", text)
    return re.sub(r"\s+", " ", text).strip()


def classify_description(text: str) -> dict:
    normalized = normalize_text(text)
    if not normalized:
        return {"status": "empty", "language": "und", "candidates": [], "primary": "General infrastructure", "ambiguous": False}
    candidates = []
    for category, phrases in RULES.items():
        matches = [phrase for phrase in phrases if normalize_text(phrase) in normalized]
        if matches:
            candidates.append({"category": category, "matches": matches, "matchCount": len(matches), "strength": min(1.0, 0.35 + len(matches) * 0.2)})
    candidates.sort(key=lambda item: item["matchCount"], reverse=True)
    language = "te" if re.search(r"[\u0C00-\u0C7F]", text) else "hi" if re.search(r"[\u0900-\u097F]", text) else "en"
    return {"status": "matched" if candidates else "unmatched", "language": language, "candidates": candidates,
            "primary": candidates[0]["category"] if candidates else "General infrastructure", "ambiguous": len(candidates) > 1}

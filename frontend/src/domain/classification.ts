const RULES: Record<string, string[]> = {
  'Potholes': ['pothole', 'potholes', 'road hole', 'గుంత', 'గుంతలు', 'सड़क का गड्ढा', 'गड्ढा', 'गड्ढे'],
  'Road damage': ['road damage', 'broken road', 'cracked road', 'damaged road', 'రోడ్డు దెబ్బ', 'రోడ్డు పాడై', 'सड़क क्षतिग्रस्त', 'टूटी सड़क'],
  'Garbage accumulation': ['garbage', 'trash', 'waste pile', 'rubbish', 'చెత్త', 'కుప్ప', 'कचरा', 'कूड़ा'],
  'Drainage problems': ['drain', 'drainage', 'blocked sewer', 'sewage', 'కాలువ', 'డ్రైనేజీ', 'नाली', 'जल निकासी'],
  'Water leakage': ['water leak', 'leaking pipe', 'pipe burst', 'నీటి లీక్', 'నీరు కార', 'पानी का रिसाव', 'पाइप लीक'],
  'Flooding': ['flood', 'waterlogging', 'water logging', 'ముంపు', 'నీరు నిలిచ', 'जलभराव', 'बाढ़'],
  'Broken streetlights': ['streetlight', 'street light', 'lamp post', 'dark road', 'వీధి దీప', 'లైట్ పనిచేయ', 'स्ट्रीट लाइट', 'बत्ती खराब'],
  'Damaged footpaths': ['footpath', 'sidewalk', 'pavement', 'వాకింగ్ మార్గం', 'ఫుట్‌పాత్', 'फुटपाथ', 'फुटपाथ टूटा'],
  'Accessibility obstacles': ['wheelchair', 'accessible', 'accessibility', 'ramp blocked', 'వీల్‌చైర్', 'అందుబాటు', 'दिव्यांग', 'व्हीलचेयर'],
  'Fallen trees': ['fallen tree', 'tree fallen', 'uprooted tree', 'చెట్టు పడ', 'చెట్లు పడ', 'पेड़ गिरा', 'गिरा हुआ पेड़'],
  'Damaged public property': ['public property', 'bench broken', 'park equipment', 'పబ్లిక్ ఆస్తి', 'పార్క్ పరికరం', 'सार्वजनिक संपत्ति'],
  'Traffic signal failures': ['traffic signal', 'signal not working', 'traffic light', 'ట్రాఫిక్ సిగ్నల్', 'సిగ్నల్ పనిచేయ', 'ट्रैफिक सिग्नल', 'लाइट खराब'],
  'Public toilet maintenance': ['public toilet', 'restroom', 'toilet maintenance', 'పబ్లిక్ టాయిలెట్', 'మరుగుదొడ్డి', 'सार्वजनिक शौचालय', 'सार्वजनिक टॉयलेट']
};
const normalize = (text: string) => text.toLowerCase().normalize('NFKC').replace(/[.,!?;:()[\]{}"'`~@#$%^&*+=|\\/<>_-]/g, ' ').replace(/\s+/g, ' ').trim();

export function classifyDescription(text: string) {
  const normalized = normalize(text);
  const candidates = Object.entries(RULES).flatMap(([category, phrases]) => {
    const matches = phrases.filter(phrase => normalized.includes(normalize(phrase)));
    return matches.length ? [{ category, matches, matchCount: matches.length, strength: Math.min(1, 0.35 + matches.length * 0.2) }] : [];
  }).sort((a, b) => b.matchCount - a.matchCount);
  const language = /[\u0C00-\u0C7F]/.test(text) ? 'te' : /[\u0900-\u097F]/.test(text) ? 'hi' : 'en';
  return { language, candidates, ambiguous: candidates.length > 1, primary: candidates[0]?.category ?? 'General infrastructure' };
}

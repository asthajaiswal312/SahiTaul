import json
import os
import re
from typing import Any

def _demo_mode() -> bool:
    return os.getenv("DEMO_MODE", "true").lower() in {"1", "true", "yes", "on"}

def extract_slip_data(text: str) -> dict[str, Any]:
    gross = re.search(r"(?:gross|loaded gross|load|total load|कुल)[^\d]*(\d+(?:\.\d+)?)", text, re.I)
    tare = re.search(r"(?:tare|empty|खाली)[^\d]*(\d+(?:\.\d+)?)", text, re.I)
    slip = re.search(r"(?:slip|receipt|पर्ची)[^\d]*(\w[\w-]*)", text, re.I)
    return {
        "gross_weight": float(gross.group(1)) if gross else None,
        "tare_weight": float(tare.group(1)) if tare else None,
        "slip_number": slip.group(1) if slip else None,
        "confidence": "demo" if _demo_mode() else "sdk",
    }

def draft_hindi_complaint(centre_name: str, district: str, shortfall_kg: float, trip_count: int) -> str:
    shortfall_text = "नियमित रूप से वजन सत्यापित है" if not shortfall_kg else f"लगभग {shortfall_kg:.2f} किलो गन्ने की कमी दर्ज हुई है"
    return (
        f"विषय: {centre_name} पर वजन संबंधी शिकायत\n\n"
        f"{district} जिले के क्रय केन्द्र {centre_name} से संबंधित "
        f"{trip_count} प्रमाणित ट्रिप में {shortfall_text}। "
        "संबंधित वजन पर्चियों और तौल प्रमाणों की जांच कर दोष सिद्ध होने पर "
        "कमी की राशि और सुधार की विधिवत कार्रवाई की जाए।"
    )

class AdaptionService:
    def __init__(self) -> None:
        self.api_key = os.getenv("ADAPTION_API_KEY")
        self.model = os.getenv("ADAPTION_MODEL", "adaption/gpt-4o-mini")
        self.demo = _demo_mode()

    def structure_slip(self, text: str) -> dict[str, Any]:
        if self.demo or not self.api_key:
            return extract_slip_data(text)
        try:
            import adaption
            prompt = "Extract only JSON fields gross_weight, tare_weight, and slip_number from this weight slip. Never estimate missing weights:\n" + text
            cls = getattr(adaption, "Client", None) or getattr(adaption, "Adaption", None)
            if cls is None:
                return extract_slip_data(text)
            client = cls(api_key=self.api_key)
            response = client.generate(model=self.model, prompt=prompt)
            content = getattr(response, "text", None) or getattr(response, "output_text", None) or str(response)
            match = re.search(r"\{.*\}", content, re.S)
            if not match:
                return extract_slip_data(text)
            parsed = json.loads(match.group(0))
            return {"gross_weight": parsed.get("gross_weight"), "tare_weight": parsed.get("tare_weight"), "slip_number": parsed.get("slip_number"), "confidence": "sdk"}
        except Exception:
            return extract_slip_data(text)

    def complaint(self, centre_name: str, district: str, shortfall_kg: float, trip_count: int) -> str:
        return draft_hindi_complaint(centre_name, district, shortfall_kg, trip_count)

adaption_service = AdaptionService()

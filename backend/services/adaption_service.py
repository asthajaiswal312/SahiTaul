import os
import re
from pathlib import Path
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
    def structure_slip(self, text: str) -> dict[str, Any]:
        parsed = extract_slip_data(text)
        parsed["confidence"] = "local_text" if not _demo_mode() else "demo_text"
        return parsed

    def extract_upload(self, content: bytes, content_type: str | None, filename: str) -> dict[str, Any]:
        text_types = {"image/svg+xml", "text/plain", "text/xml", "application/xml"}
        text_extensions = {".svg", ".txt", ".xml"}
        if content_type in text_types or Path(filename).suffix.lower() in text_extensions:
            return self.structure_slip(content.decode("utf-8", errors="ignore"))
        return {
            "gross_weight": None,
            "tare_weight": None,
            "slip_number": None,
            "confidence": "manual_review_required",
        }

    def complaint(self, centre_name: str, district: str, shortfall_kg: float, trip_count: int) -> str:
        return draft_hindi_complaint(centre_name, district, shortfall_kg, trip_count)

adaption_service = AdaptionService()

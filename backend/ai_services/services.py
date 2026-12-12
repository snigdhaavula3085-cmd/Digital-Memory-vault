"""AI enrichment, OCR, vision captioning, summarization, and semantic search services.

Integrates:
- Sentence Transformers (all-MiniLM-L6-v2) with hashed TF-IDF + keyword search fallback
- Configurable Vision Model (OpenAI-compatible / Gemini) with Pillow visual analyzer fallback
- Configurable LLM Summarizer with extractive NLP + mood detection fallback
- Tesseract OCR (pytesseract) + pypdf text extraction
"""

import base64
from collections import Counter
from datetime import date, time
import hashlib
import io
import math
import os
import re
import shutil
from typing import Any

from django.conf import settings
import requests

from memories.exif import extract_image_metadata

STOPWORDS = {
    "a", "an", "the", "and", "or", "but", "in", "on", "at", "to", "for", "of",
    "with", "by", "from", "up", "about", "into", "through", "during", "before",
    "after", "above", "below", "between", "is", "are", "was", "were", "be",
    "been", "being", "have", "has", "had", "do", "does", "did", "will", "would",
    "could", "should", "may", "might", "must", "can", "i", "me", "my", "we",
    "our", "you", "your", "he", "she", "it", "they", "them", "their", "this",
    "that", "these", "those", "very", "just", "so", "too", "also", "then",
    "find", "show", "get", "give", "search",
}

SEMANTIC_SYNONYMS: dict[str, list[str]] = {
    "photo": ["photograph", "picture", "snapshot", "pic", "image", "selfie", "photos"],
    "photos": ["photo", "photograph", "picture", "snapshot", "image"],
    "video": ["clip", "recording", "movie", "footage", "vlog", "videos"],
    "audio": ["voice", "speech", "recording", "memo", "podcast", "song"],
    "voice": ["audio", "speech", "recording", "memo", "podcast"],
    "diary": ["journal", "entry", "thoughts", "reflection", "personal"],
    "note": ["memo", "notes", "reminder", "jotting", "writeup"],
    "document": ["doc", "pdf", "certificate", "receipt", "transcript", "file", "paper"],
    "trip": ["travel", "vacation", "holiday", "journey", "tour", "adventure", "roadtrip", "getaway"],
    "travel": ["trip", "vacation", "tour", "flight", "beach", "mountains", "destination"],
    "farewell": ["graduation", "sendoff", "goodbye", "convocation", "college", "last"],
    "college": ["university", "campus", "semester", "hostel", "classmates", "farewell", "degree"],
    "friends": ["friend", "friendship", "buddies", "gang", "squad", "classmates", "reunion"],
    "family": ["parents", "mom", "dad", "mother", "father", "sister", "brother", "home", "relatives"],
    "birthday": ["bday", "cake", "party", "candles", "celebration", "wishes"],
    "anniversary": ["wedding", "milestone", "celebration", "together", "years"],
    "goa": ["beach", "trip", "coast", "sunset", "travel"],
}

MOOD_KEYWORDS: dict[str, list[str]] = {
    "Joyful": ["happy", "joy", "excited", "fun", "laughed", "celebrate", "wonderful", "amazing", "best"],
    "Grateful": ["grateful", "thankful", "blessed", "appreciate", "kind", "love", "warm"],
    "Nostalgic": ["miss", "remember", "childhood", "throwback", "memories", "old", "farewell", "years"],
    "Peaceful": ["calm", "quiet", "peace", "sunset", "relax", "breeze", "morning", "serene"],
    "Reflective": ["learned", "thought", "realized", "goal", "future", "journal", "challenge", "growth"],
}

CATEGORY_KEYWORDS: dict[str, list[str]] = {
    "Birthdays": ["birthday", "bday", "cake", "candles", "party", "wishes", "born"],
    "Family": ["family", "mom", "dad", "mother", "father", "sister", "brother", "parents", "grandma", "grandpa", "home", "wedding", "anniversary"],
    "Friends": ["friend", "friends", "friendship", "buddies", "gang", "squad", "hangout", "reunion", "party"],
    "College": ["college", "university", "campus", "farewell", "hostel", "semester", "exam", "graduation", "degree", "classmates", "hackathon"],
    "Travel": ["travel", "trip", "vacation", "holiday", "beach", "mountain", "mountains", "flight", "tour", "goa", "coorg", "roadtrip", "trek", "sunset"],
    "Childhood": ["childhood", "kid", "school", "young", "playground", "toy"],
    "Work & Documents": ["certificate", "receipt", "invoice", "resume", "contract", "transcript", "offer", "document", "report", "office", "project"],
}


def suggest_category(text: str, memory_type: str = "") -> dict[str, Any]:
    """Predicts the most fitting memory category and suggested tags from text & type."""
    tokens = set(expand_tokens(tokenize(text)))
    best_cat = ""
    best_score = 0
    for cat, keywords in CATEGORY_KEYWORDS.items():
        hits = len(tokens & set(keywords))
        if hits > best_score:
            best_score = hits
            best_cat = cat

    if not best_cat:
        if memory_type == "document":
            best_cat = "Work & Documents"
        elif memory_type == "diary":
            best_cat = "Personal Reflections"
        else:
            best_cat = "Personal"

    freq = Counter(tokenize(text))
    suggested_tags = [w for w, _ in freq.most_common(5) if len(w) >= 3]
    return {"category": best_cat, "confidence": min(1.0, round(0.45 + 0.15 * best_score, 2)), "suggested_tags": suggested_tags}

VECTOR_DIM = 256
_ST_MODEL = None


def _get_sentence_transformer():
    global _ST_MODEL
    if not getattr(settings, "USE_SENTENCE_TRANSFORMERS", False):
        return None
    if _ST_MODEL is None:
        try:
            from sentence_transformers import SentenceTransformer

            model_name = getattr(settings, "SENTENCE_TRANSFORMER_MODEL", "all-MiniLM-L6-v2")
            _ST_MODEL = SentenceTransformer(model_name)
        except Exception:
            _ST_MODEL = False
    return _ST_MODEL if _ST_MODEL else None


def _configure_tesseract() -> bool:
    try:
        import pytesseract

        configured = getattr(settings, "TESSERACT_CMD", "")
        candidates = [
            configured,
            shutil.which("tesseract") or "",
            r"C:\Program Files\Tesseract-OCR\tesseract.exe",
            r"C:\Program Files (x86)\Tesseract-OCR\tesseract.exe",
        ]
        for path in candidates:
            if path and os.path.isfile(path):
                pytesseract.pytesseract.tesseract_cmd = path
                return True
        return False
    except Exception:
        return False


def get_ai_status() -> dict[str, Any]:
    st_active = _get_sentence_transformer() is not None
    tess_active = _configure_tesseract()
    vision_provider = getattr(settings, "AI_VISION_PROVIDER", "local")
    vision_key = bool(getattr(settings, "AI_VISION_API_KEY", ""))
    text_provider = getattr(settings, "AI_TEXT_PROVIDER", "local")
    text_key = bool(getattr(settings, "AI_TEXT_API_KEY", ""))

    return {
        "semantic_search": {
            "engine": "sentence-transformers" if st_active else "tfidf-semantic-fallback",
            "model": getattr(settings, "SENTENCE_TRANSFORMER_MODEL", "all-MiniLM-L6-v2") if st_active else "hashed-tfidf-256",
            "sentence_transformers_enabled": st_active,
        },
        "vision": {
            "provider": vision_provider if (vision_provider != "local" and vision_key) else "local-pillow-exif",
            "model": getattr(settings, "AI_VISION_MODEL", "") if vision_key else "pillow-scene-analyzer",
            "external_configured": vision_provider != "local" and vision_key,
        },
        "summarization": {
            "provider": text_provider if (text_provider != "local" and text_key) else "local-extractive-nlp",
            "model": getattr(settings, "AI_TEXT_MODEL", "") if text_key else "extractive-tfidf-v1",
            "external_configured": text_provider != "local" and text_key,
        },
        "ocr": {
            "tesseract_available": tess_active,
            "pdf_extraction": True,
        },
    }


def tokenize(text: str) -> list[str]:
    words = re.findall(r"[a-z0-9]+", (text or "").lower())
    return [w for w in words if len(w) > 1 and w not in STOPWORDS]


def expand_tokens(tokens: list[str]) -> list[str]:
    expanded = list(tokens)
    for tok in tokens:
        if tok in SEMANTIC_SYNONYMS:
            expanded.extend(SEMANTIC_SYNONYMS[tok])
        if tok.endswith("s") and len(tok) > 3:
            expanded.append(tok[:-1])
    return expanded


def compute_embedding(text: str) -> list[float]:
    """Produces a normalized embedding vector via SentenceTransformers or hashed semantic TF-IDF."""
    model = _get_sentence_transformer()
    if model is not None:
        vec = model.encode(text or "", normalize_embeddings=True)
        return [float(x) for x in vec.tolist()]

    tokens = expand_tokens(tokenize(text))
    if not tokens:
        return []

    counts = Counter(tokens)
    raw_tokens = tokenize(text)
    for i in range(len(raw_tokens) - 1):
        bigram = f"{raw_tokens[i]}_{raw_tokens[i + 1]}"
        counts[bigram] += 1.5

    vec = [0.0] * VECTOR_DIM
    for term, weight in counts.items():
        digest = hashlib.md5(term.encode("utf-8")).digest()
        bucket = int.from_bytes(digest[:2], "big") % VECTOR_DIM
        sign = 1.0 if (digest[2] & 1) == 0 else -1.0
        vec[bucket] += sign * (1.0 + math.log(weight))

    norm = math.sqrt(sum(v * v for v in vec))
    if norm == 0:
        return []
    return [round(v / norm, 5) for v in vec]


def cosine_similarity(vec_a: list[float], vec_b: list[float]) -> float:
    if not vec_a or not vec_b or len(vec_a) != len(vec_b):
        return 0.0
    return sum(a * b for a, b in zip(vec_a, vec_b))


def semantic_rank_memories(query: str, memories: list[Any], limit: int = 30) -> list[tuple[Any, float, list[str], str]]:
    """Ranks memories via Sentence Transformers / vector similarity with keyword-search fallback."""
    query = (query or "").strip()
    if not query:
        return [(m, 1.0, ["Recent memory"], "none") for m in memories[:limit]]

    st_active = _get_sentence_transformer() is not None
    engine_used = "sentence-transformers" if st_active else "semantic-tfidf"

    q_vec = compute_embedding(query)
    q_raw_tokens = tokenize(query)
    q_tokens = set(expand_tokens(q_raw_tokens))
    q_lower = query.lower()

    results: list[tuple[Any, float, list[str], str]] = []
    for mem in memories:
        corpus = mem.searchable_corpus()
        mem_vec = mem.embedding_vector if (mem.embedding_vector and len(mem.embedding_vector) == len(q_vec)) else compute_embedding(corpus)
        vec_score = cosine_similarity(q_vec, mem_vec)

        mem_tokens = set(expand_tokens(tokenize(corpus)))
        overlap = len(q_tokens & mem_tokens) / max(len(q_tokens), 1)

        reasons: list[str] = []
        title_bonus = 0.0
        if q_lower in mem.title.lower() or any(t in mem.title.lower() for t in q_raw_tokens):
            title_bonus = 0.25
            reasons.append("Title")

        if mem.location and (q_lower in mem.location.lower() or any(t in mem.location.lower() for t in q_raw_tokens)):
            title_bonus += 0.12
            reasons.append(f"Location: {mem.location}")

        if mem.ai_caption and any(t in mem.ai_caption.lower() for t in q_raw_tokens):
            reasons.append("AI Vision Caption")

        if mem.ocr_text and any(t in mem.ocr_text.lower() for t in q_raw_tokens):
            reasons.append("OCR Text")

        type_bonus = 0.0
        if ("photo" in q_lower or "picture" in q_lower or "pic" in q_lower) and mem.memory_type == "photo":
            type_bonus = 0.18
            reasons.append("Photo type")
        elif ("video" in q_lower or "clip" in q_lower) and mem.memory_type == "video":
            type_bonus = 0.18
            reasons.append("Video type")
        elif ("voice" in q_lower or "audio" in q_lower) and mem.memory_type in ("audio", "voice"):
            type_bonus = 0.18
            reasons.append("Audio type")
        elif ("diary" in q_lower or "note" in q_lower or "journal" in q_lower) and mem.memory_type in ("diary", "note"):
            type_bonus = 0.15
            reasons.append("Diary/Note")
        elif ("doc" in q_lower or "pdf" in q_lower) and mem.memory_type == "document":
            type_bonus = 0.18
            reasons.append("Document")

        keyword_hit = q_lower in corpus.lower()
        keyword_bonus = 0.2 if keyword_hit else 0.0
        if keyword_hit and not reasons:
            reasons.append("Keyword match")

        score = round(0.50 * max(vec_score, 0.0) + 0.30 * overlap + title_bonus + type_bonus + keyword_bonus, 4)
        if score >= 0.08 or keyword_hit:
            if not reasons:
                reasons.append("Semantic similarity")
            mode = engine_used if vec_score > 0.05 else "keyword-fallback"
            results.append((mem, min(score, 1.0), reasons[:4], mode))

    results.sort(key=lambda item: item[1], reverse=True)
    return results[:limit]


def _call_external_text_summarizer(text: str) -> str | None:
    provider = getattr(settings, "AI_TEXT_PROVIDER", "local")
    api_key = getattr(settings, "AI_TEXT_API_KEY", "")
    model = getattr(settings, "AI_TEXT_MODEL", "gpt-4o-mini")
    base_url = getattr(settings, "AI_TEXT_BASE_URL", "https://api.openai.com/v1").rstrip("/")
    if not api_key or provider == "local":
        return None

    prompt = (
        "Summarize this personal memory or diary entry concisely in 2-3 warm, clear sentences "
        "preserving key people, places, and feelings:\n\n"
        f"{text[:4000]}"
    )
    try:
        if provider == "openai_compatible":
            resp = requests.post(
                f"{base_url}/chat/completions",
                headers={"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"},
                json={
                    "model": model,
                    "messages": [{"role": "user", "content": prompt}],
                    "max_tokens": 180,
                    "temperature": 0.4,
                },
                timeout=12,
            )
            resp.raise_for_status()
            return resp.json()["choices"][0]["message"]["content"].strip()
        if provider == "gemini":
            resp = requests.post(
                f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent",
                params={"key": api_key},
                json={"contents": [{"parts": [{"text": prompt}]}]},
                timeout=12,
            )
            resp.raise_for_status()
            return resp.json()["candidates"][0]["content"]["parts"][0]["text"].strip()
    except Exception:
        return None
    return None


def summarize_text(text: str, max_sentences: int = 3) -> dict[str, Any]:
    """Summarizes diary entries/notes via configured LLM or extractive NLP fallback."""
    cleaned = re.sub(r"\s+", " ", (text or "").strip())
    if not cleaned:
        return {"summary": "", "mood": "", "suggested_tags": [], "provider": "none"}

    tokens = tokenize(cleaned)
    freq = Counter(tokens)

    # Mood detection
    detected_mood = ""
    best_mood_hits = 0
    token_set = set(tokens)
    for mood, keywords in MOOD_KEYWORDS.items():
        hits = len(token_set & set(keywords))
        if hits > best_mood_hits:
            best_mood_hits = hits
            detected_mood = mood

    top_tags = [word for word, _ in freq.most_common(5) if len(word) >= 3]

    external_summary = _call_external_text_summarizer(cleaned)
    if external_summary:
        return {
            "summary": external_summary,
            "mood": detected_mood,
            "suggested_tags": top_tags,
            "provider": getattr(settings, "AI_TEXT_PROVIDER", "external"),
        }

    sentences = [s.strip() for s in re.split(r"(?<=[.!?])\s+", cleaned) if len(s.strip()) > 8]
    if len(sentences) <= max_sentences:
        summary = cleaned if len(cleaned) <= 280 else cleaned[:277].rstrip() + "..."
    else:
        scored: list[tuple[int, float, str]] = []
        max_freq = max(freq.values()) if freq else 1
        for idx, sent in enumerate(sentences):
            sent_tokens = tokenize(sent)
            if not sent_tokens:
                continue
            tf_score = sum(freq[t] / max_freq for t in sent_tokens) / len(sent_tokens)
            position_bonus = 0.15 if idx == 0 else (0.08 if idx == len(sentences) - 1 else 0.0)
            scored.append((idx, tf_score + position_bonus, sent))

        top_sentences = sorted(scored, key=lambda x: x[1], reverse=True)[:max_sentences]
        top_sentences.sort(key=lambda x: x[0])
        summary = " ".join(item[2] for item in top_sentences)

    return {
        "summary": summary,
        "mood": detected_mood,
        "suggested_tags": top_tags,
        "provider": "local-extractive-nlp",
    }


def _call_external_vision(raw_bytes: bytes, mime_type: str, title: str, location: str) -> str | None:
    provider = getattr(settings, "AI_VISION_PROVIDER", "local")
    api_key = getattr(settings, "AI_VISION_API_KEY", "")
    model = getattr(settings, "AI_VISION_MODEL", "gpt-4o-mini")
    base_url = getattr(settings, "AI_VISION_BASE_URL", "https://api.openai.com/v1").rstrip("/")
    if not api_key or provider == "local":
        return None

    b64 = base64.b64encode(raw_bytes).decode("ascii")
    context = f"Title hint: '{title}'. " if title else ""
    if location:
        context += f"Location hint: '{location}'. "
    prompt = (
        f"Describe this personal memory photograph clearly in 1-2 natural, searchable sentences. "
        f"Mention scene, setting, objects, lighting, and mood. {context}"
    )

    try:
        if provider == "openai_compatible":
            resp = requests.post(
                f"{base_url}/chat/completions",
                headers={"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"},
                json={
                    "model": model,
                    "messages": [
                        {
                            "role": "user",
                            "content": [
                                {"type": "text", "text": prompt},
                                {"type": "image_url", "image_url": {"url": f"data:{mime_type};base64,{b64}"}},
                            ],
                        }
                    ],
                    "max_tokens": 140,
                },
                timeout=15,
            )
            resp.raise_for_status()
            return resp.json()["choices"][0]["message"]["content"].strip()
        if provider == "gemini":
            resp = requests.post(
                f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent",
                params={"key": api_key},
                json={
                    "contents": [
                        {
                            "parts": [
                                {"text": prompt},
                                {"inline_data": {"mime_type": mime_type, "data": b64}},
                            ]
                        }
                    ]
                },
                timeout=15,
            )
            resp.raise_for_status()
            return resp.json()["candidates"][0]["content"]["parts"][0]["text"].strip()
    except Exception:
        return None
    return None


def analyze_image(file_obj, title: str = "", location: str = "", mime_type: str = "image/jpeg") -> dict[str, Any]:
    """Extracts EXIF capture date, OCR text, and generates image description via vision model or local fallback."""
    result: dict[str, Any] = {
        "caption": "",
        "captured_date": None,
        "captured_time": None,
        "exif_metadata": {},
        "suggested_tags": [],
        "ocr_text": "",
        "provider": "local-pillow-exif",
    }
    if file_obj is None:
        return result

    exif_meta = extract_image_metadata(file_obj)
    result["exif_metadata"] = {
        k: (v.isoformat() if isinstance(v, (date, time)) else v) for k, v in exif_meta.items() if v
    }
    result["captured_date"] = exif_meta.get("captured_date")
    result["captured_time"] = exif_meta.get("captured_time")

    pos = file_obj.tell() if hasattr(file_obj, "tell") else None
    try:
        from PIL import Image

        if hasattr(file_obj, "seek"):
            file_obj.seek(0)
        raw_bytes = file_obj.read()
        img = Image.open(io.BytesIO(raw_bytes))
        width, height = img.size
        orientation = "landscape" if width > height * 1.1 else ("portrait" if height > width * 1.1 else "square")

        # Try configurable external vision model first
        ext_caption = _call_external_vision(raw_bytes, mime_type or "image/jpeg", title, location)
        if ext_caption:
            result["caption"] = ext_caption
            result["provider"] = getattr(settings, "AI_VISION_PROVIDER", "external")
        else:
            thumb = img.convert("RGB").resize((32, 32))
            pixels = list(thumb.getdata())
            avg_r = sum(p[0] for p in pixels) / len(pixels)
            avg_g = sum(p[1] for p in pixels) / len(pixels)
            avg_b = sum(p[2] for p in pixels) / len(pixels)
            brightness = (avg_r + avg_g + avg_b) / 3.0

            if abs(avg_r - avg_g) < 12 and abs(avg_g - avg_b) < 12:
                tone = "classic monochrome/neutral"
            elif avg_r > avg_b + 30 and brightness > 120:
                tone = "warm golden"
            elif avg_b > avg_r + 20:
                tone = "cool sky/ocean"
            elif avg_g > avg_r + 15 and avg_g > avg_b + 15:
                tone = "lush outdoor green"
            elif brightness < 75:
                tone = "evening/low-light"
            else:
                tone = "vibrant"

            context_bits = []
            if title:
                context_bits.append(f"capturing '{title}'")
            if location:
                context_bits.append(f"at {location}")
            if exif_meta.get("camera_model"):
                context_bits.append(f"shot on {exif_meta['camera_model']}")
            context_str = " ".join(context_bits)
            caption = f"A {tone} {orientation} photograph ({width}x{height}px)"
            if context_str:
                caption += f" {context_str}"
            caption += "."
            result["caption"] = caption

        result["suggested_tags"] = [orientation, "photograph"]

        # Optional Tesseract OCR on image
        if _configure_tesseract():
            try:
                import pytesseract

                extracted = pytesseract.image_to_string(img).strip()
                if extracted:
                    result["ocr_text"] = extracted[:4000]
            except Exception:
                pass
    except Exception:
        pass
    finally:
        if pos is not None and hasattr(file_obj, "seek"):
            file_obj.seek(pos)

    return result


def extract_document_text(file_obj, filename: str = "") -> str:
    """Extracts text from PDF, plain text/CSV/Markdown, or images via Tesseract OCR."""
    if file_obj is None:
        return ""
    _, ext = os.path.splitext((filename or "").lower())
    pos = file_obj.tell() if hasattr(file_obj, "tell") else None
    try:
        if hasattr(file_obj, "seek"):
            file_obj.seek(0)
        raw = file_obj.read()
        if ext in (".txt", ".md", ".csv"):
            return raw.decode("utf-8", errors="replace")[:12000]
        if ext == ".pdf":
            try:
                from pypdf import PdfReader

                reader = PdfReader(io.BytesIO(raw))
                chunks = [page.extract_text() or "" for page in reader.pages[:25]]
                return "\n".join(chunks).strip()[:12000]
            except Exception:
                return ""
        if ext in (".png", ".jpg", ".jpeg", ".webp", ".bmp") and _configure_tesseract():
            try:
                from PIL import Image
                import pytesseract

                img = Image.open(io.BytesIO(raw))
                return pytesseract.image_to_string(img).strip()[:12000]
            except Exception:
                return ""
    finally:
        if pos is not None and hasattr(file_obj, "seek"):
            file_obj.seek(pos)
    return ""


def enrich_memory_ai(memory, uploaded_file=None, run_ai: bool = True, explicit_date_provided: bool = False) -> None:
    """Populates EXIF capture date, AI image description, OCR text, NLP summary, tags, and embedding."""
    if uploaded_file is not None:
        if memory.memory_type == "photo":
            img_info = analyze_image(
                uploaded_file,
                title=memory.title,
                location=memory.location,
                mime_type=memory.mime_type or "image/jpeg",
            )
            if img_info["exif_metadata"]:
                memory.exif_metadata = img_info["exif_metadata"]
            if img_info["captured_date"] and not explicit_date_provided:
                memory.captured_date = img_info["captured_date"]
            if img_info["captured_time"] and not memory.captured_time:
                memory.captured_time = img_info["captured_time"]
            if img_info["caption"] and not memory.ai_caption:
                memory.ai_caption = img_info["caption"]
                memory.ai_model_info = img_info.get("provider", "local")
            if img_info["ocr_text"] and not memory.ocr_text:
                memory.ocr_text = img_info["ocr_text"]
            if img_info["suggested_tags"]:
                memory.ai_suggested_tags = list(
                    dict.fromkeys((memory.ai_suggested_tags or []) + img_info["suggested_tags"])
                )[:8]
        elif memory.memory_type == "document":
            extracted = extract_document_text(uploaded_file, filename=memory.original_filename or uploaded_file.name)
            if extracted:
                memory.ocr_text = extracted

    if run_ai:
        text_for_summary = memory.get_content_text() or memory.ocr_text or memory.description
        if text_for_summary and (len(text_for_summary) > 100 or memory.memory_type in ("diary", "note", "document")):
            nlp = summarize_text(text_for_summary)
            if nlp["summary"] and not memory.ai_summary:
                memory.ai_summary = nlp["summary"]
            if nlp["mood"] and not memory.mood:
                memory.mood = nlp["mood"]
            if nlp["suggested_tags"]:
                memory.ai_suggested_tags = list(
                    dict.fromkeys((memory.ai_suggested_tags or []) + nlp["suggested_tags"])
                )[:8]

    if run_ai and not memory.category:
        cat_info = suggest_category(
            " ".join(filter(None, [memory.title, memory.description, memory.get_content_text(), memory.ocr_text, memory.location])),
            memory_type=memory.memory_type,
        )
        memory.category = cat_info["category"]

    memory.embedding_vector = compute_embedding(memory.searchable_corpus())

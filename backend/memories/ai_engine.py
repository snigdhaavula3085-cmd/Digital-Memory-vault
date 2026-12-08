"""AI enrichment & semantic search engine for Digital Memory Vault.

Supports Sentence Transformers and Tesseract OCR when configured, with fast,
pure-Python NLP, TF-IDF semantic vector search, EXIF extraction, and PDF text
extraction built in so every AI feature works out of the box.
"""

from collections import Counter
from datetime import date, datetime
import hashlib
import io
import math
import os
import re
from typing import Any

from django.conf import settings

STOPWORDS = {
    "a", "an", "the", "and", "or", "but", "in", "on", "at", "to", "for", "of",
    "with", "by", "from", "up", "about", "into", "through", "during", "before",
    "after", "above", "below", "between", "is", "are", "was", "were", "be",
    "been", "being", "have", "has", "had", "do", "does", "did", "will", "would",
    "could", "should", "may", "might", "must", "can", "i", "me", "my", "we",
    "our", "you", "your", "he", "she", "it", "they", "them", "their", "this",
    "that", "these", "those", "very", "just", "so", "too", "also", "then",
}

SEMANTIC_SYNONYMS: dict[str, list[str]] = {
    "photo": ["photograph", "picture", "snapshot", "pic", "image", "selfie", "photos"],
    "photos": ["photo", "photograph", "picture", "snapshot", "image"],
    "video": ["clip", "recording", "movie", "footage", "vlog", "videos"],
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
    # Include bigrams for phrase matching (e.g. "college farewell", "december trip")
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


def semantic_rank_memories(query: str, memories: list[Any], limit: int = 30) -> list[tuple[Any, float]]:
    """Ranks memories for a natural-language query using vector similarity + semantic & temporal signals."""
    query = (query or "").strip()
    if not query:
        return [(m, 1.0) for m in memories[:limit]]

    q_vec = compute_embedding(query)
    q_tokens = set(expand_tokens(tokenize(query)))
    q_lower = query.lower()

    results: list[tuple[Any, float]] = []
    for mem in memories:
        corpus = mem.searchable_corpus()
        mem_vec = mem.embedding_vector or compute_embedding(corpus)
        vec_score = cosine_similarity(q_vec, mem_vec)

        mem_tokens = set(expand_tokens(tokenize(corpus)))
        overlap = len(q_tokens & mem_tokens) / max(len(q_tokens), 1)

        title_bonus = 0.25 if any(t in mem.title.lower() for t in tokenize(query)) else 0.0
        type_bonus = 0.0
        if ("photo" in q_lower or "picture" in q_lower) and mem.memory_type == "photo":
            type_bonus = 0.18
        elif ("video" in q_lower or "clip" in q_lower) and mem.memory_type == "video":
            type_bonus = 0.18
        elif ("voice" in q_lower or "audio" in q_lower) and mem.memory_type == "voice":
            type_bonus = 0.18
        elif ("diary" in q_lower or "note" in q_lower) and mem.memory_type in ("diary", "note"):
            type_bonus = 0.15
        elif ("doc" in q_lower or "pdf" in q_lower) and mem.memory_type == "document":
            type_bonus = 0.18

        score = round(0.55 * max(vec_score, 0.0) + 0.35 * overlap + title_bonus + type_bonus, 4)
        if score >= 0.08:
            results.append((mem, score))

    results.sort(key=lambda item: item[1], reverse=True)
    return results[:limit]


def summarize_text(text: str, max_sentences: int = 3) -> dict[str, Any]:
    """Extractive NLP summarizer with mood detection and keyword tag extraction."""
    cleaned = re.sub(r"\s+", " ", (text or "").strip())
    if not cleaned:
        return {"summary": "", "mood": "", "suggested_tags": []}

    sentences = [s.strip() for s in re.split(r"(?<=[.!?])\s+", cleaned) if len(s.strip()) > 8]
    tokens = tokenize(cleaned)
    freq = Counter(tokens)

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
    return {
        "summary": summary,
        "mood": detected_mood,
        "suggested_tags": top_tags,
    }


def analyze_image(file_obj, title: str = "", location: str = "") -> dict[str, Any]:
    """Extracts EXIF capture date, resolution, dominant visual tone, and descriptive caption."""
    result: dict[str, Any] = {
        "caption": "",
        "captured_date": None,
        "suggested_tags": [],
        "ocr_text": "",
    }
    if file_obj is None:
        return result

    try:
        from PIL import ExifTags, Image

        pos = file_obj.tell() if hasattr(file_obj, "tell") else None
        if hasattr(file_obj, "seek"):
            file_obj.seek(0)
        raw_bytes = file_obj.read()
        if pos is not None and hasattr(file_obj, "seek"):
            file_obj.seek(pos)

        img = Image.open(io.BytesIO(raw_bytes))
        width, height = img.size
        orientation = "landscape" if width > height * 1.1 else ("portrait" if height > width * 1.1 else "square")

        # Extract EXIF DateTimeOriginal
        exif_data = img.getexif()
        if exif_data:
            tag_map = {ExifTags.TAGS.get(k, k): v for k, v in exif_data.items()}
            dt_str = tag_map.get("DateTimeOriginal") or tag_map.get("DateTime")
            if isinstance(dt_str, str):
                for fmt in ("%Y:%m:%d %H:%M:%S", "%Y-%m-%d %H:%M:%S"):
                    try:
                        result["captured_date"] = datetime.strptime(dt_str.strip(), fmt).date()
                        break
                    except ValueError:
                        continue

        # Dominant color tone estimation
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
        context_str = " ".join(context_bits)
        caption = f"A {tone} {orientation} photograph ({width}x{height}px)"
        if context_str:
            caption += f" {context_str}"
        caption += "."

        result["caption"] = caption
        result["suggested_tags"] = [orientation, "photograph", tone.split("/")[0].split()[0]]

        # Optional Tesseract OCR on image if available
        try:
            import pytesseract

            extracted = pytesseract.image_to_string(img).strip()
            if extracted:
                result["ocr_text"] = extracted[:4000]
        except Exception:
            pass
    except Exception:
        pass

    return result


def extract_document_text(file_obj, filename: str = "") -> str:
    """Extracts text from PDF or plain-text/markdown documents (and images via OCR if available)."""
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
                chunks = [page.extract_text() or "" for page in reader.pages[:20]]
                return "\n".join(chunks).strip()[:12000]
            except Exception:
                return ""
        if ext in (".png", ".jpg", ".jpeg", ".webp", ".bmp"):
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


def enrich_memory_ai(memory, uploaded_file=None, run_ai: bool = True) -> None:
    """Populates AI caption, OCR text, NLP summary, suggested tags, and semantic embedding."""
    if uploaded_file is not None:
        if memory.memory_type == "photo":
            img_info = analyze_image(uploaded_file, title=memory.title, location=memory.location)
            if img_info["caption"] and not memory.ai_caption:
                memory.ai_caption = img_info["caption"]
            if img_info["ocr_text"] and not memory.ocr_text:
                memory.ocr_text = img_info["ocr_text"]
            if img_info["captured_date"] and memory.captured_date == date.today():
                memory.captured_date = img_info["captured_date"]
            if img_info["suggested_tags"]:
                memory.ai_suggested_tags = list(dict.fromkeys((memory.ai_suggested_tags or []) + img_info["suggested_tags"]))
        elif memory.memory_type == "document":
            extracted = extract_document_text(uploaded_file, filename=memory.original_filename or uploaded_file.name)
            if extracted:
                memory.ocr_text = extracted

    if run_ai:
        text_for_summary = memory.get_content_text() or memory.ocr_text or memory.description
        if text_for_summary and (len(text_for_summary) > 120 or memory.memory_type in ("diary", "note", "document")):
            nlp = summarize_text(text_for_summary)
            if nlp["summary"]:
                memory.ai_summary = nlp["summary"]
            if nlp["mood"] and not memory.mood:
                memory.mood = nlp["mood"]
            if nlp["suggested_tags"]:
                memory.ai_suggested_tags = list(dict.fromkeys((memory.ai_suggested_tags or []) + nlp["suggested_tags"]))[:8]

    memory.embedding_vector = compute_embedding(memory.searchable_corpus())

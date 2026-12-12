from django.shortcuts import get_object_or_404
from rest_framework import status
from rest_framework.parsers import JSONParser, MultiPartParser
from rest_framework.response import Response
from rest_framework.views import APIView

from memories.models import Memory
from memories.serializers import MemorySerializer
from .services import (
    analyze_image,
    compute_embedding,
    extract_document_text,
    get_ai_status,
    semantic_rank_memories,
    suggest_category,
    summarize_text,
)


class AIStatusView(APIView):
    """Returns configured AI capabilities (Sentence Transformers, Vision model, Tesseract OCR, Summarizer)."""

    def get(self, request):
        return Response(get_ai_status())


class SemanticSearchView(APIView):
    """Natural-language AI semantic search with keyword fallback across user memories."""

    def get(self, request):
        query = request.query_params.get("q", "").strip()
        qs = (
            Memory.objects.filter(user=request.user, is_deleted=False)
            .select_related("collection")
            .prefetch_related("tags")
        )
        memories = list(qs)
        ranked = semantic_rank_memories(query, memories, limit=30)
        results = []
        for mem, score, reasons, engine_mode in ranked:
            item = MemorySerializer(mem, context={"request": request}).data
            item["relevance_score"] = score
            item["match_reasons"] = reasons
            item["search_mode"] = engine_mode
            results.append(item)
        return Response({"query": query, "count": len(results), "results": results})


class SummarizeMemoryView(APIView):
    """Generates and optionally persists an AI summary for a memory or raw text."""

    def post(self, request):
        memory_id = request.data.get("memory_id")
        raw_text = request.data.get("text", "")
        if memory_id:
            memory = get_object_or_404(Memory, pk=memory_id, user=request.user, is_deleted=False)
            source = raw_text or memory.get_content_text() or memory.ocr_text or memory.description
            nlp = summarize_text(source)
            if nlp["summary"]:
                memory.ai_summary = nlp["summary"]
            if nlp["mood"] and not memory.mood:
                memory.mood = nlp["mood"]
            if nlp["suggested_tags"]:
                memory.ai_suggested_tags = list(
                    dict.fromkeys((memory.ai_suggested_tags or []) + nlp["suggested_tags"])
                )[:8]
            memory.embedding_vector = compute_embedding(memory.searchable_corpus())
            memory.save()
            return Response({"result": nlp, "memory": MemorySerializer(memory, context={"request": request}).data})

        if not raw_text.strip():
            return Response({"detail": "Provide 'memory_id' or non-empty 'text'."}, status=status.HTTP_400_BAD_REQUEST)
        return Response({"result": summarize_text(raw_text)})


class DescribeImageView(APIView):
    """Generates or regenerates an AI image description for an existing photo memory."""

    parser_classes = (MultiPartParser, JSONParser)

    def post(self, request):
        memory_id = request.data.get("memory_id")
        if memory_id:
            memory = get_object_or_404(Memory, pk=memory_id, user=request.user, is_deleted=False)
            if not memory.file:
                return Response({"detail": "This memory does not have an image file."}, status=400)
            with memory.file.open("rb") as f:
                info = analyze_image(
                    f,
                    title=memory.title,
                    location=memory.location,
                    mime_type=memory.mime_type or "image/jpeg",
                )
            if info["caption"]:
                memory.ai_caption = info["caption"]
                memory.ai_model_info = info.get("provider", "local")
            if info["ocr_text"] and not memory.ocr_text:
                memory.ocr_text = info["ocr_text"]
            memory.embedding_vector = compute_embedding(memory.searchable_corpus())
            memory.save()
            return Response({"result": info, "memory": MemorySerializer(memory, context={"request": request}).data})

        uploaded = request.FILES.get("file")
        if not uploaded:
            return Response({"detail": "Provide 'memory_id' or upload a 'file'."}, status=400)
        info = analyze_image(uploaded, title=request.data.get("title", ""), location=request.data.get("location", ""))
        return Response({"result": info})


class ExtractOCRView(APIView):
    """Extracts text from an image/document memory or uploaded file using Tesseract / pypdf."""

    parser_classes = (MultiPartParser, JSONParser)

    def post(self, request):
        memory_id = request.data.get("memory_id")
        if memory_id:
            memory = get_object_or_404(Memory, pk=memory_id, user=request.user, is_deleted=False)
            if not memory.file:
                return Response({"detail": "This memory has no attached file."}, status=400)
            with memory.file.open("rb") as f:
                extracted = extract_document_text(f, filename=memory.original_filename or memory.file.name)
            memory.ocr_text = extracted
            memory.embedding_vector = compute_embedding(memory.searchable_corpus())
            memory.save()
            return Response({"ocr_text": extracted, "memory": MemorySerializer(memory, context={"request": request}).data})

        uploaded = request.FILES.get("file")
        if not uploaded:
            return Response({"detail": "Provide 'memory_id' or upload a 'file'."}, status=400)
        extracted = extract_document_text(uploaded, filename=uploaded.name)
        return Response({"ocr_text": extracted})


class CategorizeMemoryView(APIView):
    """Suggests category and tags for a memory or draft title/description."""

    def post(self, request):
        memory_id = request.data.get("memory_id")
        if memory_id:
            memory = get_object_or_404(Memory, pk=memory_id, user=request.user, is_deleted=False)
            source = " ".join(filter(None, [memory.title, memory.description, memory.get_content_text(), memory.ocr_text, memory.location]))
            info = suggest_category(source, memory_type=memory.memory_type)
            memory.category = info["category"]
            memory.ai_suggested_tags = list(dict.fromkeys((memory.ai_suggested_tags or []) + info["suggested_tags"]))[:8]
            memory.embedding_vector = compute_embedding(memory.searchable_corpus())
            memory.save()
            return Response({"result": info, "memory": MemorySerializer(memory, context={"request": request}).data})

        text = request.data.get("text", "")
        memory_type = request.data.get("memory_type", "")
        return Response({"result": suggest_category(text, memory_type=memory_type)})

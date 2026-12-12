from django.shortcuts import get_object_or_404
from rest_framework import permissions, status, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response

from accounts.permissions import IsOwner
from memories.models import Memory
from .models import Collection
from .serializers import CollectionSerializer


class CollectionViewSet(viewsets.ModelViewSet):
    """CRUD and memory-assignment endpoints for user collections and categories."""

    serializer_class = CollectionSerializer
    permission_classes = (permissions.IsAuthenticated, IsOwner)

    def get_queryset(self):
        return Collection.objects.filter(user=self.request.user)

    def perform_create(self, serializer):
        serializer.save(user=self.request.user)

    @action(detail=True, methods=["post"], url_path="add-memory")
    def add_memory(self, request, pk=None):
        collection = self.get_object()
        memory_id = request.data.get("memory_id")
        memory = get_object_or_404(Memory, pk=memory_id, user=request.user, is_deleted=False)
        memory.collection = collection
        memory.save(update_fields=["collection", "updated_at"])
        return Response({"detail": f"Added '{memory.title}' to '{collection.name}'."})

    @action(detail=True, methods=["post"], url_path="remove-memory")
    def remove_memory(self, request, pk=None):
        collection = self.get_object()
        memory_id = request.data.get("memory_id")
        memory = get_object_or_404(Memory, pk=memory_id, user=request.user, collection=collection)
        memory.collection = None
        memory.save(update_fields=["collection", "updated_at"])
        return Response({"detail": f"Removed '{memory.title}' from '{collection.name}'."})

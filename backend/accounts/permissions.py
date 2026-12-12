from rest_framework.permissions import BasePermission


class IsAdminRole(BasePermission):
    """Allows access only to users with ADMIN role or Django superuser status."""

    def has_permission(self, request, view):
        user = request.user
        return bool(user and user.is_authenticated and (user.role == "ADMIN" or user.is_superuser))


class IsOwner(BasePermission):
    """Enforces strict privacy by default: only the owning user may access their personal records."""

    def has_object_permission(self, request, view, obj):
        user = request.user
        if not user or not user.is_authenticated:
            return False
        owner = getattr(obj, "user", None)
        return owner == user

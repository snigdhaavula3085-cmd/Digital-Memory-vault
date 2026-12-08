from django.conf import settings
from django.contrib.auth import get_user_model
from django.utils import timezone
from rest_framework import generics, permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.views import TokenObtainPairView

from .models import PasswordResetToken
from .permissions import IsAdminRole
from .serializers import (
    AdminUserSerializer,
    ChangePasswordSerializer,
    PasswordResetConfirmSerializer,
    PasswordResetRequestSerializer,
    RegisterSerializer,
    UserProfileSerializer,
    VaultTokenObtainPairSerializer,
)

User = get_user_model()


class VaultTokenObtainPairView(TokenObtainPairView):
    serializer_class = VaultTokenObtainPairSerializer


class RegisterView(generics.CreateAPIView):
    queryset = User.objects.all()
    permission_classes = (permissions.AllowAny,)
    serializer_class = RegisterSerializer

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()

        # Provision default starter collections for new user
        from memories.models import Collection

        default_collections = [
            ("Birthdays", "Birthday celebrations, cakes, and wishes", "#ec4899", "cake"),
            ("Family Moments", "Precious time with family", "#f59e0b", "heart"),
            ("Friendships", "Unforgettable hangout memories", "#10b981", "users"),
            ("Travel Experiences", "Trips, road adventures, and destinations", "#3b82f6", "plane"),
            ("College Life", "Campus memories, classes, and farewells", "#8b5cf6", "graduation-cap"),
            ("Special Occasions", "Milestones, anniversaries, and achievements", "#ef4444", "sparkles"),
        ]
        for name, desc, color, icon in default_collections:
            Collection.objects.get_or_create(
                user=user,
                name=name,
                defaults={"description": desc, "color": color, "icon": icon},
            )

        refresh = RefreshToken.for_user(user)
        return Response(
            {
                "user": UserProfileSerializer(user).data,
                "access": str(refresh.access_token),
                "refresh": str(refresh),
            },
            status=status.HTTP_201_CREATED,
        )


class ProfileView(generics.RetrieveUpdateAPIView):
    serializer_class = UserProfileSerializer

    def get_object(self):
        return self.request.user


class ChangePasswordView(APIView):
    def post(self, request):
        serializer = ChangePasswordSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        if not request.user.check_password(serializer.validated_data["current_password"]):
            return Response({"detail": "Current password is incorrect."}, status=status.HTTP_400_BAD_REQUEST)
        request.user.set_password(serializer.validated_data["new_password"])
        request.user.save()
        return Response({"detail": "Password updated successfully."})


class PasswordResetRequestView(APIView):
    permission_classes = (permissions.AllowAny,)

    def post(self, request):
        serializer = PasswordResetRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        email = serializer.validated_data["email"]
        user = User.objects.filter(email__iexact=email).first()
        payload = {"detail": "If an account with that email exists, a recovery token has been issued."}
        if user:
            reset_obj = PasswordResetToken.create_for_user(user)
            if settings.DEBUG:
                payload["dev_reset_token"] = reset_obj.token
        return Response(payload, status=status.HTTP_200_OK)


class PasswordResetConfirmView(APIView):
    permission_classes = (permissions.AllowAny,)

    def post(self, request):
        serializer = PasswordResetConfirmSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        token_value = serializer.validated_data["token"]
        reset_obj = PasswordResetToken.objects.filter(token=token_value).select_related("user").first()
        if not reset_obj or not reset_obj.is_valid:
            return Response({"detail": "Invalid or expired reset token."}, status=status.HTTP_400_BAD_REQUEST)
        user = reset_obj.user
        user.set_password(serializer.validated_data["new_password"])
        user.save()
        reset_obj.used_at = timezone.now()
        reset_obj.save(update_fields=["used_at"])
        return Response({"detail": "Password has been reset successfully."})


class LogoutView(APIView):
    def post(self, request):
        refresh_token = request.data.get("refresh")
        if refresh_token:
            try:
                token = RefreshToken(refresh_token)
                token.blacklist()
            except Exception:
                pass
        return Response({"detail": "Logged out successfully."})


class AdminUserListView(generics.ListAPIView):
    """RBAC-protected endpoint accessible only to ADMIN role."""

    permission_classes = (IsAdminRole,)
    serializer_class = AdminUserSerializer
    queryset = User.objects.all().order_by("-date_joined")


class AdminUserRoleUpdateView(APIView):
    permission_classes = (IsAdminRole,)

    def patch(self, request, pk):
        target = generics.get_object_or_404(User, pk=pk)
        role = request.data.get("role")
        is_active = request.data.get("is_active")
        if role in (User.Role.USER, User.Role.ADMIN):
            target.role = role
        if isinstance(is_active, bool):
            target.is_active = is_active
        target.save()
        return Response(AdminUserSerializer(target).data)

from django.conf import settings
from django.contrib.auth import authenticate, get_user_model
from django.core.mail import send_mail
from django.core.signing import BadSignature, SignatureExpired, TimestampSigner
from django.utils import timezone
from rest_framework import generics, permissions, status
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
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
from .totp import build_otpauth_uri, generate_totp_secret, verify_totp_code

User = get_user_model()
_2FA_SIGNER = TimestampSigner(salt="dmv-2fa-login")


class VaultTokenObtainPairView(TokenObtainPairView):
    serializer_class = VaultTokenObtainPairSerializer

    def post(self, request, *args, **kwargs):
        email = (request.data.get("email") or "").strip()
        password = request.data.get("password") or ""
        otp_code = (request.data.get("otp_code") or "").strip()
        user = authenticate(request, username=email, password=password)
        if user is not None and user.two_factor_enabled:
            if not otp_code:
                challenge = _2FA_SIGNER.sign(str(user.id))
                return Response(
                    {
                        "requires_2fa": True,
                        "challenge_token": challenge,
                        "detail": "Two-factor authentication code required.",
                    },
                    status=status.HTTP_200_OK,
                )
            if not verify_totp_code(user.two_factor_secret, otp_code):
                return Response({"detail": "Invalid 2FA verification code."}, status=status.HTTP_400_BAD_REQUEST)
        return super().post(request, *args, **kwargs)


class TwoFactorLoginView(APIView):
    permission_classes = (permissions.AllowAny,)

    def post(self, request):
        challenge_token = request.data.get("challenge_token", "")
        otp_code = request.data.get("otp_code", "")
        try:
            user_id = _2FA_SIGNER.unsign(challenge_token, max_age=300)
        except (BadSignature, SignatureExpired):
            return Response({"detail": "2FA login session expired. Please sign in again."}, status=400)

        user = generics.get_object_or_404(User, pk=user_id, is_active=True)
        if not verify_totp_code(user.two_factor_secret, otp_code):
            return Response({"detail": "Invalid 6-digit verification code."}, status=400)

        refresh = RefreshToken.for_user(user)
        return Response(
            {
                "user": UserProfileSerializer(user, context={"request": request}).data,
                "access": str(refresh.access_token),
                "refresh": str(refresh),
            }
        )


class TwoFactorSetupView(APIView):
    def post(self, request):
        user = request.user
        secret = generate_totp_secret()
        user.two_factor_secret = secret
        user.save(update_fields=["two_factor_secret"])
        return Response(
            {
                "secret": secret,
                "otpauth_uri": build_otpauth_uri(secret, user.email),
            }
        )


class TwoFactorVerifySetupView(APIView):
    def post(self, request):
        user = request.user
        code = request.data.get("otp_code", "")
        if not user.two_factor_secret:
            return Response({"detail": "Run 2FA setup first."}, status=400)
        if not verify_totp_code(user.two_factor_secret, code):
            return Response({"detail": "Invalid 6-digit verification code."}, status=400)
        user.two_factor_enabled = True
        user.save(update_fields=["two_factor_enabled"])
        return Response({"detail": "Two-factor authentication enabled.", "two_factor_enabled": True})


class TwoFactorDisableView(APIView):
    def post(self, request):
        user = request.user
        password = request.data.get("password", "")
        if not user.check_password(password):
            return Response({"detail": "Incorrect password."}, status=400)
        user.two_factor_enabled = False
        user.two_factor_secret = ""
        user.save(update_fields=["two_factor_enabled", "two_factor_secret"])
        return Response({"detail": "Two-factor authentication disabled.", "two_factor_enabled": False})


class RegisterView(generics.CreateAPIView):
    queryset = User.objects.all()
    permission_classes = (permissions.AllowAny,)
    serializer_class = RegisterSerializer

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()

        # Provision default starter collections for new user
        from collections.models import Collection

        default_collections = [
            ("Childhood", "Early memories, school days, and family albums", "#8b5cf6", "sparkles", "childhood"),
            ("Family", "Precious moments with family and loved ones", "#ec4899", "heart", "family"),
            ("Friends", "Unforgettable hangouts and celebrations", "#10b981", "users", "friends"),
            ("College", "Campus milestones, hostels, and farewells", "#6366f1", "graduation-cap", "college"),
            ("Travel", "Trips, road adventures, and destinations", "#3b82f6", "plane", "travel"),
        ]
        for name, desc, color, icon, cat_type in default_collections:
            Collection.objects.get_or_create(
                user=user,
                name=name,
                defaults={
                    "description": desc,
                    "color": color,
                    "icon": icon,
                    "category_type": cat_type,
                },
            )

        refresh = RefreshToken.for_user(user)
        return Response(
            {
                "user": UserProfileSerializer(user, context={"request": request}).data,
                "access": str(refresh.access_token),
                "refresh": str(refresh),
            },
            status=status.HTTP_201_CREATED,
        )


class ProfileView(generics.RetrieveUpdateAPIView):
    serializer_class = UserProfileSerializer
    parser_classes = (MultiPartParser, FormParser, JSONParser)

    def get_object(self):
        return self.request.user

    def perform_update(self, serializer):
        if self.request.data.get("remove_avatar") in ("true", True, "1"):
            user = self.get_object()
            if user.avatar:
                user.avatar.delete(save=False)
            serializer.save(avatar=None)
            return
        serializer.save()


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
            try:
                send_mail(
                    subject="Digital Memory Vault – Password Reset Token",
                    message=(
                        f"Hello {user.first_name or user.username},\n\n"
                        f"Use this token to reset your Digital Memory Vault password (valid for 30 minutes):\n"
                        f"{reset_obj.token}\n"
                    ),
                    from_email=settings.DEFAULT_FROM_EMAIL,
                    recipient_list=[user.email],
                    fail_silently=True,
                )
            except Exception:
                pass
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

import re
from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from rest_framework import serializers
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer

User = get_user_model()


class VaultTokenObtainPairSerializer(TokenObtainPairSerializer):
    """Returns JWT tokens along with basic user profile and role metadata."""

    @classmethod
    def get_token(cls, user):
        token = super().get_token(user)
        token["email"] = user.email
        token["role"] = user.role
        return token

    def validate(self, attrs):
        data = super().validate(attrs)
        data["user"] = UserProfileSerializer(self.user, context=self.context).data
        return data


class RegisterSerializer(serializers.ModelSerializer):
    full_name = serializers.CharField(write_only=True, required=False, allow_blank=True)
    username = serializers.CharField(required=False, allow_blank=True)
    password = serializers.CharField(write_only=True, validators=[validate_password])
    password_confirm = serializers.CharField(write_only=True)

    class Meta:
        model = User
        fields = ("id", "email", "username", "full_name", "first_name", "last_name", "password", "password_confirm")

    def validate_email(self, value):
        clean = value.strip().lower()
        if User.objects.filter(email__iexact=clean).exists():
            raise serializers.ValidationError("An account with this email address already exists.")
        return clean

    def validate(self, attrs):
        if attrs["password"] != attrs["password_confirm"]:
            raise serializers.ValidationError({"password_confirm": "Passwords do not match."})
        return attrs

    def create(self, validated_data):
        validated_data.pop("password_confirm")
        full_name = (validated_data.pop("full_name", "") or "").strip()
        if full_name and not validated_data.get("first_name"):
            parts = full_name.split(None, 1)
            validated_data["first_name"] = parts[0]
            if len(parts) > 1 and not validated_data.get("last_name"):
                validated_data["last_name"] = parts[1]

        username = (validated_data.get("username") or "").strip()
        if not username:
            base = re.sub(r"[^a-zA-Z0-9_]", "", (validated_data.get("email", "user").split("@")[0])) or "vaultuser"
            candidate = base[:24]
            idx = 1
            while User.objects.filter(username__iexact=candidate).exists():
                candidate = f"{base[:20]}_{idx}"
                idx += 1
            validated_data["username"] = candidate

        password = validated_data.pop("password")
        user = User(**validated_data)
        user.set_password(password)
        user.save()
        return user


class UserProfileSerializer(serializers.ModelSerializer):
    avatar_url = serializers.SerializerMethodField(read_only=True)
    full_name = serializers.SerializerMethodField(read_only=True)

    class Meta:
        model = User
        fields = (
            "id",
            "email",
            "username",
            "first_name",
            "last_name",
            "full_name",
            "role",
            "bio",
            "phone",
            "location",
            "avatar",
            "avatar_url",
            "theme_preference",
            "two_factor_enabled",
            "storage_quota_bytes",
            "encrypt_sensitive_notes",
            "allow_memory_sharing",
            "enable_on_this_day_notifications",
            "enable_reminder_notifications",
            "enable_email_notifications",
            "auto_ai_enrichment",
            "date_joined",
        )
        read_only_fields = ("id", "email", "role", "two_factor_enabled", "storage_quota_bytes", "date_joined")

    def get_avatar_url(self, obj) -> str | None:
        if not obj.avatar:
            return None
        request = self.context.get("request")
        url = obj.avatar.url
        return request.build_absolute_uri(url) if request else url

    def get_full_name(self, obj) -> str:
        full = f"{obj.first_name} {obj.last_name}".strip()
        return full or obj.username


class PasswordResetRequestSerializer(serializers.Serializer):
    email = serializers.EmailField()


class PasswordResetConfirmSerializer(serializers.Serializer):
    token = serializers.CharField()
    new_password = serializers.CharField(write_only=True, validators=[validate_password])


class ChangePasswordSerializer(serializers.Serializer):
    current_password = serializers.CharField(write_only=True)
    new_password = serializers.CharField(write_only=True, validators=[validate_password])


class AdminUserSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ("id", "email", "username", "role", "is_active", "storage_quota_bytes", "date_joined")

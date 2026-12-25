"""Application configuration loaded from environment variables."""

import secrets

from pydantic import AliasChoices, Field, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


OFFICIAL_SITE = "https://www.opspecta.com.br"


class Settings(BaseSettings):
    """Application settings."""

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    app_env: str = "production"
    secret_key: str = ""
    algorithm: str = "HS256"
    jwt_issuer: str = "opspecta-api"
    jwt_audience: str = "opspecta-app"
    access_token_expire_minutes: int = 15
    refresh_token_expire_days: int = 7
    refresh_secret_key: str = ""
    seed_test_accounts: bool = False
    test_account_password: str | None = None
    public_registration_enabled: bool = False
    registration_allowed_emails: list[str] = Field(default_factory=list)

    # The owner of this mailbox becomes the master account after confirming the
    # code sent to it. The same steps recover the account if the password is lost.
    master_email: str = ""

    # SMTP account that sends the registration codes (port 465 or STARTTLS).
    smtp_host: str = ""
    smtp_port: int = 587
    smtp_username: str = ""
    smtp_password: str = Field(default="", repr=False)
    smtp_from: str = ""

    cors_origins: list[str] = ["http://localhost:3000", "http://127.0.0.1:3000"]

    database_url: str = "sqlite:///./fpconnect.db"
    redis_url: str = "redis://localhost:6379/0"

    openai_api_key: str = "sk-placeholder"
    # Explicit deployment-level authorization required in addition to each
    # individual request's opt-in; defaults to disabled for healthcare data.
    ai_external_processing_enabled: bool = False

    s3_endpoint_url: str = Field(
        default="http://localhost:9000",
        validation_alias=AliasChoices("S3_ENDPOINT_URL", "MINIO_ENDPOINT"),
    )
    s3_access_key_id: str = Field(
        default="minioadmin",
        validation_alias=AliasChoices("S3_ACCESS_KEY_ID", "MINIO_ACCESS_KEY"),
    )
    s3_secret_access_key: str = Field(
        default="minioadmin",
        validation_alias=AliasChoices("S3_SECRET_ACCESS_KEY", "MINIO_SECRET_KEY"),
    )
    s3_bucket_name: str = Field(
        default="fpconnect-ticket-attachments",
        validation_alias=AliasChoices("S3_BUCKET_NAME", "MINIO_BUCKET"),
    )
    s3_region: str = "us-east-1"
    s3_presigned_url_expire_seconds: int = 3600
    max_upload_size_bytes: int = 5 * 1024 * 1024

    @property
    def email_from(self) -> str:
        """Sender address; defaults to the authenticated mailbox."""
        return self.smtp_from or self.smtp_username

    @property
    def email_configured(self) -> bool:
        """Whether the deployment can send e-mail."""
        return bool(self.smtp_host and self.smtp_username and self.smtp_password)

    @model_validator(mode="after")
    def validate_security(self):
        """Prevent insecure key defaults outside development and enforce minimum key size."""
        self.registration_allowed_emails = sorted(
            {
                email.strip().lower()
                for email in self.registration_allowed_emails
                if email.strip()
            }
        )
        self.master_email = self.master_email.strip().lower()
        # Google shows app passwords with non-breaking spaces, which come along when
        # pasted and cannot be sent in an SMTP login.
        self.smtp_password = self.smtp_password.replace("\u00a0", " ").strip()
        if self.seed_test_accounts:
            if self.app_env != "development":
                raise ValueError(
                    "SEED_TEST_ACCOUNTS can only be enabled in development"
                )
            if not self.test_account_password or len(self.test_account_password) < 12:
                raise ValueError(
                    "TEST_ACCOUNT_PASSWORD must be at least 12 characters when seeding test accounts"
                )
        if not self.secret_key:
            if self.app_env != "development":
                raise ValueError("SECRET_KEY must be set to a strong value")
            self.secret_key = secrets.token_urlsafe(48)
        if len(self.secret_key) < 32:
            raise ValueError("SECRET_KEY must be at least 32 characters long")
        if not self.refresh_secret_key:
            if self.app_env != "development":
                raise ValueError("REFRESH_SECRET_KEY must be set to a strong value")
            self.refresh_secret_key = secrets.token_urlsafe(48)
        if len(self.refresh_secret_key) < 32:
            raise ValueError("REFRESH_SECRET_KEY must be at least 32 characters long")
        if self.algorithm != "HS256":
            raise ValueError("ALGORITHM must be HS256")
        if not self.jwt_issuer.strip() or not self.jwt_audience.strip():
            raise ValueError("JWT_ISSUER and JWT_AUDIENCE must not be empty")
        if any(origin == "*" for origin in self.cors_origins):
            raise ValueError("CORS_ORIGINS must not contain a wildcard")
        if self.app_env != "development" and any(
            not origin.startswith("https://") for origin in self.cors_origins
        ):
            raise ValueError("Production CORS origins must use HTTPS")
        # The other domains redirect here, so a deployment that forgets this
        # origin would block every login from the browser.
        if self.app_env != "development" and OFFICIAL_SITE not in self.cors_origins:
            self.cors_origins = [*self.cors_origins, OFFICIAL_SITE]
        if (
            self.app_env != "development"
            and self.public_registration_enabled
            and not self.registration_allowed_emails
        ):
            raise ValueError(
                "REGISTRATION_ALLOWED_EMAILS is required when production registration is enabled"
            )
        return self


settings = Settings()

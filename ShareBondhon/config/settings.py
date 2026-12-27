"""Django settings for the ShareBondhon modular marketplace API."""

import io
import os
import re
from datetime import timedelta
from pathlib import Path
from urllib.parse import urlparse

import environ
from django import VERSION as DJANGO_VERSION
from django.core.exceptions import ImproperlyConfigured

BASE_DIR = Path(__file__).resolve().parent.parent

env = environ.Env(
    DEBUG=(bool, False),
    ALLOWED_HOSTS=(list, ["localhost", "127.0.0.1"]),
    CORS_ALLOWED_ORIGINS=(list, []),
)


def load_dotenv_file():
    """Load dotenv entries while keeping malformed-line errors value-free."""
    dotenv_path = BASE_DIR / ".env"
    if not dotenv_path.exists():
        return

    entries = []
    for line_number, raw_line in enumerate(
        dotenv_path.read_text(encoding="utf-8").splitlines(),
        start=1,
    ):
        line = raw_line.strip()
        if not line or line.startswith("#"):
            continue
        if line.startswith("export "):
            line = line[7:].lstrip()
        if "=" not in line:
            raise ImproperlyConfigured(
                f"Malformed .env entry on line {line_number}; expected KEY=VALUE."
            )
        key, value = line.split("=", 1)
        key = key.strip()
        if not re.fullmatch(r"[A-Za-z_][A-Za-z0-9_]*", key):
            raise ImproperlyConfigured(
                f"Malformed .env key on line {line_number}; expected a valid variable name."
            )
        entries.append(f"{key}={value.strip()}")

    environ.Env.read_env(io.StringIO("\n".join(entries)))


load_dotenv_file()

SECRET_KEY = env("SECRET_KEY")
DEBUG = env("DEBUG")
FRONTEND_URL = env("FRONTEND_URL", default="http://localhost:3000").rstrip("/")
BACKEND_URL = env("BACKEND_URL", default="http://127.0.0.1:8000").rstrip("/")
ADMIN_URL = env("ADMIN_URL", default="manage-portal/").strip("/") + "/"

# Build ALLOWED_HOSTS safely from .env + Render runtime hostname + BACKEND_URL host
ALLOWED_HOSTS = list(env("ALLOWED_HOSTS"))
RENDER_EXTERNAL_HOSTNAME = os.environ.get("RENDER_EXTERNAL_HOSTNAME", "").strip()
_extra_hosts = [RENDER_EXTERNAL_HOSTNAME, urlparse(BACKEND_URL).hostname or ""]
for _host in _extra_hosts:
    if _host and _host not in ALLOWED_HOSTS:
        ALLOWED_HOSTS.append(_host)

# SSLCommerz Payment Gateway (Sandbox by default)
SSLCOMMERZ_STORE_ID = env("SSLCOMMERZ_STORE_ID", default="")
SSLCOMMERZ_STORE_PASS = env("SSLCOMMERZ_STORE_PASS", default="")
SSLCOMMERZ_IS_SANDBOX = env.bool("SSLCOMMERZ_IS_SANDBOX", default=True)
SSLCOMMERZ_BASE_URL = (
    "https://sandbox.sslcommerz.com"
    if SSLCOMMERZ_IS_SANDBOX
    else "https://securepay.sslcommerz.com"
)

# Pluggable Auto-Shipping Courier Providers (Pathao & RedX Sandbox)
PATHAO_BASE_URL = env(
    "PATHAO_BASE_URL",
    default="https://courier-api-sandbox.pathao.com",
).rstrip("/")
PATHAO_API_TOKEN = env("PATHAO_API_TOKEN", default="")

REDX_BASE_URL = env(
    "REDX_BASE_URL",
    default="https://sandbox.redx.com.bd/v1.0.0-beta",
).rstrip("/")
REDX_API_TOKEN = env("REDX_API_TOKEN", default="")

# Google OAuth 2.0 (Google Identity Services)
GOOGLE_OAUTH_CLIENT_ID = env("GOOGLE_OAUTH_CLIENT_ID", default="")
GOOGLE_OAUTH_CLIENT_SECRET = env("GOOGLE_OAUTH_CLIENT_SECRET", default="")

INSTALLED_APPS = [
    # Django built-in apps
    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",
    # Third-party apps
    "rest_framework",
    "rest_framework_simplejwt.token_blacklist",
    "drf_spectacular",
    "drf_spectacular_sidecar",
    "corsheaders",
    # ShareBondhon domain apps (18 modular business modules)
    "apps.accounts.apps.AccountsConfig",
    "apps.addresses.apps.AddressesConfig",
    "apps.sellers.apps.SellersConfig",
    "apps.categories.apps.CategoriesConfig",
    "apps.products.apps.ProductsConfig",
    "apps.inventory.apps.InventoryConfig",
    "apps.cart.apps.CartConfig",
    "apps.wishlist.apps.WishlistConfig",
    "apps.orders.apps.OrdersConfig",
    "apps.payments.apps.PaymentsConfig",
    "apps.shipping.apps.ShippingConfig",
    "apps.commissions.apps.CommissionsConfig",
    "apps.wallets.apps.WalletsConfig",
    "apps.reviews.apps.ReviewsConfig",
    "apps.complaints.apps.ComplaintsConfig",
    "apps.notifications.apps.NotificationsConfig",
    "apps.audit_logs.apps.AuditLogsConfig",
    "apps.dashboard.apps.DashboardConfig",
]

MIDDLEWARE = [
    "django.middleware.security.SecurityMiddleware",
    "whitenoise.middleware.WhiteNoiseMiddleware",
    "django.middleware.gzip.GZipMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "corsheaders.middleware.CorsMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
]

ROOT_URLCONF = "config.urls"

TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "DIRS": [],
        "APP_DIRS": True,
        "OPTIONS": {
            "context_processors": [
                "django.template.context_processors.request",
                "django.contrib.auth.context_processors.auth",
                "django.contrib.messages.context_processors.messages",
            ],
        },
    },
]

WSGI_APPLICATION = "config.wsgi.application"
ASGI_APPLICATION = "config.asgi.application"

# Defaults to SQLite for fast local development/testing.
# Set DATABASE_URL=postgres://user:pass@host:5432/dbname for PostgreSQL.
DATABASES = {
    "default": env.db(
        "DATABASE_URL",
        default=f"sqlite:///{BASE_DIR / 'db.sqlite3'}",
    )
}
if "sqlite" not in DATABASES["default"]["ENGINE"]:
    DATABASES["default"]["CONN_MAX_AGE"] = env.int("DB_CONN_MAX_AGE", default=60)
    DATABASES["default"]["CONN_HEALTH_CHECKS"] = True
    if env.bool("DB_SSL_REQUIRE", default=False):
        DATABASES["default"].setdefault("OPTIONS", {})["sslmode"] = "require"

AUTH_USER_MODEL = "accounts.User"
AUTHENTICATION_BACKENDS = ["django.contrib.auth.backends.ModelBackend"]

AUTH_PASSWORD_VALIDATORS = [
    {"NAME": "django.contrib.auth.password_validation.UserAttributeSimilarityValidator"},
    {"NAME": "django.contrib.auth.password_validation.MinimumLengthValidator"},
    {"NAME": "django.contrib.auth.password_validation.CommonPasswordValidator"},
    {"NAME": "django.contrib.auth.password_validation.NumericPasswordValidator"},
]

REST_FRAMEWORK = {
    "DEFAULT_AUTHENTICATION_CLASSES": [
        "rest_framework_simplejwt.authentication.JWTAuthentication",
    ],
    "DEFAULT_PERMISSION_CLASSES": [
        "rest_framework.permissions.IsAuthenticated",
    ],
    "DEFAULT_PAGINATION_CLASS": "core.pagination.StandardResultsSetPagination",
    "PAGE_SIZE": 20,
    "DEFAULT_SCHEMA_CLASS": "drf_spectacular.openapi.AutoSchema",
    "DEFAULT_THROTTLE_RATES": {
        "login": "10/min",
        "otp": "5/hour",
        "password_reset": "5/hour",
        "register": "10/hour",
    },
}

SIMPLE_JWT = {
    "ACCESS_TOKEN_LIFETIME": timedelta(minutes=15),
    "REFRESH_TOKEN_LIFETIME": timedelta(days=7),
    "ROTATE_REFRESH_TOKENS": True,
    "BLACKLIST_AFTER_ROTATION": True,
    "UPDATE_LAST_LOGIN": True,
}

PASSWORD_RESET_TIMEOUT = 300

SPECTACULAR_SETTINGS = {
    "TITLE": "ShareBondhon API",
    "DESCRIPTION": (
        "Modular multi-vendor marketplace API for ShareBondhon (শেয়ারবন্ধন) "
        "with UUID primary keys, multi-role user profiles, verified medicine safety "
        "compliance, multi-vendor order splitting, 10% commission tracking, and seller wallets."
    ),
    "VERSION": "1.0.0",
    "SERVE_INCLUDE_SCHEMA": False,
    # Self-hosted Swagger UI & ReDoc assets (served via WhiteNoise — zero jsdelivr CDN errors)
    "SWAGGER_UI_DIST": "SIDECAR",
    "SWAGGER_UI_FAVICON_HREF": "SIDECAR",
    "REDOC_DIST": "SIDECAR",
    "TAGS": [
        {"name": "System", "description": "Health check and API metadata."},
        {"name": "Accounts", "description": "Authentication, OTP verification, profiles, and recovery."},
        {"name": "Addresses", "description": "Customer, seller pickup, and delivery addresses."},
        {"name": "Sellers", "description": "Seller onboarding, documents, verification, and manager approvals."},
        {"name": "Categories", "description": "Marketplace categories and subcategories."},
        {"name": "Products", "description": "Products, category-specific details (Book/Clothing/Medicine), and approvals."},
        {"name": "Inventory", "description": "Stock availability, reservations, movements, and history."},
        {"name": "Cart", "description": "Multi-vendor shopping cart management."},
        {"name": "Wishlist", "description": "Wishlists and move-to-cart actions."},
        {"name": "Orders", "description": "Checkout, multi-vendor seller orders, cancellation, and tracking."},
        {"name": "Payments", "description": "Payment initiation, verification, transactions, and refunds."},
        {"name": "Shipping", "description": "Courier services, shipments, booking, and tracking events."},
        {"name": "Commissions", "description": "Commission rates, calculations, and platform revenue reports."},
        {"name": "Wallets", "description": "Seller wallet balances, ledger transactions, and payouts."},
        {"name": "Reviews", "description": "Verified purchase product reviews and seller ratings."},
        {"name": "Complaints", "description": "Complaints, responses, and manager resolution."},
        {"name": "Notifications", "description": "In-app notifications and preferences."},
        {"name": "Audit Logs", "description": "Immutable manager/admin audit trail."},
        {"name": "Dashboard", "description": "Manager overview and marketplace reports."},
    ],
}

CORS_ALLOWED_ORIGINS = list(env("CORS_ALLOWED_ORIGINS"))
if FRONTEND_URL.startswith(("http://", "https://")) and FRONTEND_URL not in CORS_ALLOWED_ORIGINS:
    CORS_ALLOWED_ORIGINS.append(FRONTEND_URL)

# Optional toggle in .env to allow Vercel preview deployments (*.vercel.app)
CORS_ALLOWED_ORIGIN_REGEXES = (
    [r"^https://[a-zA-Z0-9-]+\.vercel\.app$"]
    if env.bool("CORS_ALLOW_VERCEL_PREVIEWS", default=False)
    else []
)

CSRF_TRUSTED_ORIGINS = list(env.list("CSRF_TRUSTED_ORIGINS", default=[]))
for _origin in (
    FRONTEND_URL,
    BACKEND_URL,
    f"https://{RENDER_EXTERNAL_HOSTNAME}" if RENDER_EXTERNAL_HOSTNAME else "",
):
    if _origin.startswith(("http://", "https://")) and _origin not in CSRF_TRUSTED_ORIGINS:
        CSRF_TRUSTED_ORIGINS.append(_origin)

EXPOSE_API_DOCS = env.bool("EXPOSE_API_DOCS", default=DEBUG)

# Baseline browser security headers (safe in both dev & prod)
SECURE_CONTENT_TYPE_NOSNIFF = True
SECURE_REFERRER_POLICY = "strict-origin-when-cross-origin"
X_FRAME_OPTIONS = "DENY"

# Production-only hardening (activated automatically when DEBUG=False)
if not DEBUG:
    SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
    SECURE_SSL_REDIRECT = env.bool("SECURE_SSL_REDIRECT", default=True)
    SESSION_COOKIE_SECURE = env.bool("SESSION_COOKIE_SECURE", default=True)
    CSRF_COOKIE_SECURE = env.bool("CSRF_COOKIE_SECURE", default=True)
    SECURE_HSTS_SECONDS = env.int("SECURE_HSTS_SECONDS", default=31536000)
    SECURE_HSTS_INCLUDE_SUBDOMAINS = env.bool("SECURE_HSTS_INCLUDE_SUBDOMAINS", default=True)
    SECURE_HSTS_PRELOAD = env.bool("SECURE_HSTS_PRELOAD", default=True)
    REST_FRAMEWORK["DEFAULT_RENDERER_CLASSES"] = [
        "rest_framework.renderers.JSONRenderer",
    ]

# Email configuration: supports both standard EMAIL_HOST_* and legacy EMAIL_* keys
SMTP_USER = env("EMAIL_HOST_USER", default="") or env("EMAIL_USER", default="")
SMTP_PASSWORD = env("EMAIL_HOST_PASSWORD", default="") or env("EMAIL_PASSWORD", default="")
SMTP_HOST = env("EMAIL_HOST", default="smtp.gmail.com")
SMTP_PORT = env.int("EMAIL_PORT", default=587)
SMTP_USE_TLS = env.bool("EMAIL_USE_TLS", default=True)
DEFAULT_FROM_EMAIL = (
    env("DEFAULT_FROM_EMAIL", default="")
    or env("EMAIL_FROM", default="")
    or SMTP_USER
    or "no-reply@example.com"
)
USE_SMTP = env.bool("USE_SMTP", default=bool(not DEBUG or (SMTP_USER and SMTP_PASSWORD)))

if DJANGO_VERSION >= (6, 1):
    mailer = {
        "BACKEND": (
            "django.core.mail.backends.smtp.EmailBackend"
            if USE_SMTP
            else "django.core.mail.backends.console.EmailBackend"
        ),
    }
    if USE_SMTP:
        mailer["OPTIONS"] = {
            "host": SMTP_HOST,
            "port": SMTP_PORT,
            "use_tls": SMTP_USE_TLS,
            "username": SMTP_USER,
            "password": SMTP_PASSWORD,
            "timeout": 15,
        }
    MAILERS = {"default": mailer}
else:
    EMAIL_BACKEND = (
        "django.core.mail.backends.smtp.EmailBackend"
        if USE_SMTP
        else "django.core.mail.backends.console.EmailBackend"
    )
    EMAIL_HOST = SMTP_HOST
    EMAIL_PORT = SMTP_PORT
    EMAIL_USE_TLS = SMTP_USE_TLS
    EMAIL_HOST_USER = SMTP_USER
    EMAIL_HOST_PASSWORD = SMTP_PASSWORD

LANGUAGE_CODE = "en-us"
TIME_ZONE = "UTC"
USE_I18N = True
USE_TZ = True

STATIC_URL = "static/"
STATIC_ROOT = BASE_DIR / "static"
MEDIA_URL = "media/"
MEDIA_ROOT = BASE_DIR / "media"

STORAGES = {
    "default": {"BACKEND": "django.core.files.storage.FileSystemStorage"},
    "staticfiles": {
        "BACKEND": (
            "whitenoise.storage.CompressedManifestStaticFilesStorage"
            if not DEBUG
            else "whitenoise.storage.CompressedStaticFilesStorage"
        )
    },
}

DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"

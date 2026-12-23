# ShareBondhon (শেয়ারবন্ধন) Backend API

Modular Django REST Framework backend for **ShareBondhon** (CSE 3292 Software Development III), architected with 18 clean domain apps, UUID primary keys, multi-role user profiles, medicine safety compliance, multi-vendor order splitting, 10% commission tracking, and seller wallets.

## Quick Start (Windows PowerShell)

```powershell
cd ShareBondhon
.\env\Scripts\Activate.ps1
python -m pip install -r requirements-dev.txt
Copy-Item .env.example .env   # then set SECRET_KEY
python manage.py migrate
python manage.py createsuperuser
python manage.py runserver
```

- Swagger UI: `http://localhost:8000/api/docs/`
- ReDoc UI: `http://localhost:8000/api/redoc/`
- Health Check: `http://localhost:8000/api/health/`
- Admin Portal: `http://localhost:8000/manage-portal/` (configurable via `ADMIN_URL`)

## PostgreSQL Setup (Staging / Production)

Install production extras and set `DATABASE_URL` in `.env`:

```powershell
python -m pip install -r requirements-prod.txt
```

```env
DATABASE_URL=postgres://sharebondhon:password@localhost:5432/sharebondhon
```

## Documentation

- [Architecture Guide](documentation/architecture.md)
- [Database Design](documentation/database_design.md)
- [Business Workflows](documentation/business_workflow.md)
- [API Documentation](documentation/api_documentation.md)

## Running Tests & Checks

```powershell
python manage.py check
python manage.py makemigrations --check --dry-run
python -m pytest
```

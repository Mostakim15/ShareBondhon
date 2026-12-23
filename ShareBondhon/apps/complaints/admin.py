from apps.complaints.models import Complaint, ComplaintResponse
from core.admin import admin_site

admin_site.register(Complaint)
admin_site.register(ComplaintResponse)

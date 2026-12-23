from rest_framework import serializers

from apps.complaints.models import Complaint, ComplaintResponse


class ComplaintResponseSerializer(serializers.ModelSerializer):
    author_email = serializers.EmailField(source="user.email", read_only=True)

    class Meta:
        model = ComplaintResponse
        fields = ["id", "author_email", "message", "created_at"]
        read_only_fields = ["id", "author_email", "created_at"]


class ComplaintSerializer(serializers.ModelSerializer):
    responses = ComplaintResponseSerializer(many=True, read_only=True)

    class Meta:
        model = Complaint
        fields = [
            "id",
            "against_user",
            "order",
            "product",
            "complaint_type",
            "description",
            "status",
            "resolution",
            "responses",
            "created_at",
            "resolved_at",
        ]
        read_only_fields = ["id", "status", "resolution", "responses", "created_at", "resolved_at"]


class ComplaintResolveSerializer(serializers.Serializer):
    resolution = serializers.CharField(max_length=2000)

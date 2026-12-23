from rest_framework import filters, viewsets

from .models import Note
from .serializers import NoteSerializer


class NoteViewSet(viewsets.ModelViewSet):
    """CRUD for the logged-in user's notes only.

    GET /api/notes/?search=term&ordering=-created_at&page=2
    """

    serializer_class = NoteSerializer
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = ["title", "content"]
    ordering_fields = ["updated_at", "created_at", "title"]

    def get_queryset(self):
        # Scoping the queryset is what stops users from reading or editing
        # each other's notes: someone else's note simply returns 404.
        return Note.objects.filter(owner=self.request.user)

    def perform_create(self, serializer):
        serializer.save(owner=self.request.user)

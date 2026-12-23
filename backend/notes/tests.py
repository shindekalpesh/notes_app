from django.contrib.auth import get_user_model
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase

from .models import Note

User = get_user_model()
PASSWORD = "S3cure-pass-123"


class AuthTests(APITestCase):
    def test_register_login_refresh_logout(self):
        r = self.client.post(
            reverse("register"),
            {"username": "asha", "email": "asha@example.com", "password": PASSWORD},
        )
        self.assertEqual(r.status_code, status.HTTP_201_CREATED)
        self.assertNotIn("password", r.data)

        r = self.client.post(reverse("login"), {"username": "asha", "password": PASSWORD})
        self.assertEqual(r.status_code, status.HTTP_200_OK)
        access, refresh = r.data["access"], r.data["refresh"]

        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {access}")
        self.assertEqual(self.client.get(reverse("me")).data["username"], "asha")

        r = self.client.post(reverse("token-refresh"), {"refresh": refresh})
        self.assertEqual(r.status_code, status.HTTP_200_OK)
        new_refresh = r.data["refresh"]

        # old refresh token was rotated out
        r = self.client.post(reverse("token-refresh"), {"refresh": refresh})
        self.assertEqual(r.status_code, status.HTTP_401_UNAUTHORIZED)

        r = self.client.post(reverse("logout"), {"refresh": new_refresh})
        self.assertEqual(r.status_code, status.HTTP_204_NO_CONTENT)
        r = self.client.post(reverse("token-refresh"), {"refresh": new_refresh})
        self.assertEqual(r.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_weak_password_rejected(self):
        r = self.client.post(
            reverse("register"),
            {"username": "x", "email": "x@example.com", "password": "12345678"},
        )
        self.assertEqual(r.status_code, status.HTTP_400_BAD_REQUEST)


class NoteTests(APITestCase):
    def setUp(self):
        self.alice = User.objects.create_user("alice", "a@example.com", PASSWORD)
        self.bob = User.objects.create_user("bob", "b@example.com", PASSWORD)
        self.client.force_authenticate(self.alice)

    def test_requires_authentication(self):
        self.client.force_authenticate(None)
        r = self.client.get(reverse("note-list"))
        self.assertEqual(r.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_create_assigns_owner(self):
        r = self.client.post(reverse("note-list"), {"title": "Hi", "content": "there"})
        self.assertEqual(r.status_code, status.HTTP_201_CREATED)
        self.assertEqual(Note.objects.get(pk=r.data["id"]).owner, self.alice)

    def test_users_only_see_their_own_notes(self):
        Note.objects.create(owner=self.alice, title="mine")
        theirs = Note.objects.create(owner=self.bob, title="theirs")

        r = self.client.get(reverse("note-list"))
        self.assertEqual([n["title"] for n in r.data["results"]], ["mine"])

        url = reverse("note-detail", args=[theirs.pk])
        self.assertEqual(self.client.get(url).status_code, status.HTTP_404_NOT_FOUND)
        self.assertEqual(
            self.client.patch(url, {"title": "hacked"}).status_code, status.HTTP_404_NOT_FOUND
        )
        self.assertEqual(self.client.delete(url).status_code, status.HTTP_404_NOT_FOUND)

    def test_search_and_pagination(self):
        for i in range(12):
            Note.objects.create(owner=self.alice, title=f"Note {i}", content="plain")
        Note.objects.create(owner=self.alice, title="Groceries", content="milk, eggs")

        r = self.client.get(reverse("note-list"))
        self.assertEqual(r.data["count"], 13)
        self.assertEqual(len(r.data["results"]), 10)

        r = self.client.get(reverse("note-list"), {"search": "eggs"})
        self.assertEqual([n["title"] for n in r.data["results"]], ["Groceries"])

    def test_pinned_notes_come_first(self):
        Note.objects.create(owner=self.alice, title="old pinned", is_pinned=True)
        Note.objects.create(owner=self.alice, title="newer")
        r = self.client.get(reverse("note-list"))
        self.assertEqual(r.data["results"][0]["title"], "old pinned")

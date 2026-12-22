from django.urls import path

from . import views


urlpatterns = [
    path("health", views.health),
    path("api/state", views.state),
    path("api/check", views.check),
]

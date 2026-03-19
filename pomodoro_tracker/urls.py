"""
URL configuration for pomodoro_tracker project.
"""
from django.urls import path, include

urlpatterns = [
    path('', include('tracker.urls')),
]

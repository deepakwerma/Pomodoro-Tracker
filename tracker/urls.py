"""URL patterns for the tracker app."""
from django.urls import path
from . import views

urlpatterns = [
    # Pages
    path('', views.home, name='home'),
    path('dashboard/', views.dashboard, name='dashboard'),

    # API endpoints
    path('api/time/', views.save_time, name='save_time'),
    path('api/analytics/', views.get_analytics, name='get_analytics'),
]

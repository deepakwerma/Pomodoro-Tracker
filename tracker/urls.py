"""URL patterns for the tracker app."""
from django.urls import path
from . import views

urlpatterns = [
    # Pages
    path('', views.home, name='home'),
    path('dashboard/', views.dashboard, name='dashboard'),
    path('leaderboard/', views.leaderboard, name='leaderboard'),
    path('tasks/', views.tasks_page, name='tasks_page'),

    # User API
    path('api/user/profile/', views.user_profile, name='user_profile'),
    path('api/user/check-username/', views.check_username, name='check_username'),

    # Time Tracking API
    path('api/time/', views.save_time, name='save_time'),
    path('api/analytics/', views.get_analytics, name='get_analytics'),

    # Leaderboard API
    path('api/leaderboard/', views.get_leaderboard, name='get_leaderboard'),

    # Task API
    path('api/tasks/', views.tasks_api, name='tasks_api'),
    path('api/tasks/<int:task_id>/', views.task_detail, name='task_detail'),
]

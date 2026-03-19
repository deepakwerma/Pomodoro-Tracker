from django.db import models


class UserProfile(models.Model):
    """
    User profile storing Clerk user data and denormalized stats for instant leaderboard.
    """
    clerk_user_id = models.CharField(max_length=255, unique=True, db_index=True)
    username = models.CharField(max_length=100, unique=True, db_index=True)
    display_name = models.CharField(max_length=100, blank=True)
    avatar_url = models.URLField(blank=True)

    # DENORMALIZED - Updated on each time save (for instant leaderboard queries)
    total_focus_minutes = models.DecimalField(
        max_digits=12, decimal_places=2, default=0, db_index=True
    )
    total_short_break_minutes = models.DecimalField(
        max_digits=12, decimal_places=2, default=0
    )
    total_long_break_minutes = models.DecimalField(
        max_digits=12, decimal_places=2, default=0
    )

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        indexes = [
            models.Index(fields=['-total_focus_minutes']),  # Leaderboard ordering
        ]

    def __str__(self):
        return f"{self.username} ({self.clerk_user_id})"


class FocusSession(models.Model):
    """
    Individual time tracking entries for Pomodoro sessions.
    """
    TYPE_CHOICES = [
        ('focus', 'Focus'),
        ('short_break', 'Short Break'),
        ('long_break', 'Long Break'),
    ]

    user = models.ForeignKey(
        UserProfile, on_delete=models.CASCADE, related_name='sessions'
    )
    minutes_spent = models.DecimalField(max_digits=10, decimal_places=2)
    type = models.CharField(max_length=20, choices=TYPE_CHOICES)

    # Separate date field for efficient daily grouping
    date = models.DateField(db_index=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['user', 'date']),
            models.Index(fields=['user', 'type', 'date']),
            models.Index(fields=['date', 'type']),  # For global stats
        ]

    def __str__(self):
        return f"{self.user.username} - {self.type}: {self.minutes_spent}min on {self.date}"


class DailyStats(models.Model):
    """
    Pre-aggregated daily stats for fast dashboard queries.
    Updated when time is saved - avoids expensive SUM queries.
    """
    user = models.ForeignKey(
        UserProfile, on_delete=models.CASCADE, related_name='daily_stats'
    )
    date = models.DateField()

    focus_minutes = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    short_break_minutes = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    long_break_minutes = models.DecimalField(max_digits=10, decimal_places=2, default=0)

    class Meta:
        unique_together = ['user', 'date']
        ordering = ['-date']
        indexes = [
            models.Index(fields=['user', 'date']),
            models.Index(fields=['date']),  # For global daily stats
        ]

    def __str__(self):
        return f"{self.user.username} - {self.date}: {self.focus_minutes}min focus"


class Task(models.Model):
    """
    Task management with deadlines and completion tracking.
    """
    PRIORITY_CHOICES = [
        ('low', 'Low'),
        ('medium', 'Medium'),
        ('high', 'High'),
    ]

    user = models.ForeignKey(
        UserProfile, on_delete=models.CASCADE, related_name='tasks'
    )
    title = models.CharField(max_length=255)
    description = models.TextField(blank=True)
    priority = models.CharField(max_length=10, choices=PRIORITY_CHOICES, default='medium')

    deadline = models.DateField(null=True, blank=True)

    is_completed = models.BooleanField(default=False, db_index=True)
    completed_at = models.DateTimeField(null=True, blank=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['user', 'is_completed']),
            models.Index(fields=['user', 'deadline']),
            models.Index(fields=['user', 'is_completed', '-completed_at']),
        ]

    def __str__(self):
        status = "✓" if self.is_completed else "○"
        return f"{status} {self.title} ({self.user.username})"

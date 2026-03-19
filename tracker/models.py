from django.db import models


class TimeEntry(models.Model):
    """
    Stores time tracking data for Pomodoro sessions.
    Optimized with indexes for efficient querying by user, type, and date.
    """
    TYPE_CHOICES = [
        ('focus', 'Focus'),
        ('short_break', 'Short Break'),
        ('long_break', 'Long Break'),
    ]

    clerk_user_id = models.CharField(max_length=255, db_index=True)
    minutes_spent = models.DecimalField(max_digits=10, decimal_places=2)
    type = models.CharField(max_length=20, choices=TYPE_CHOICES, db_index=True)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['clerk_user_id', 'created_at']),
            models.Index(fields=['clerk_user_id', 'type', 'created_at']),
        ]

    def __str__(self):
        return f"{self.clerk_user_id} - {self.type}: {self.minutes_spent}min"

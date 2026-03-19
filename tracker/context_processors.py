"""Context processors for tracker app."""
from django.conf import settings


def clerk_context(request):
    """Add Clerk-related context variables to all templates."""
    return {
        'CLERK_PUBLISHABLE_KEY': settings.CLERK_PUBLISHABLE_KEY,
        'clerk_user_id': getattr(request, 'clerk_user_id', None),
        'is_authenticated': bool(getattr(request, 'clerk_user_id', None)),
    }

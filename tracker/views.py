"""Views for the Pomodoro tracker app."""
import json
from datetime import timedelta
from decimal import Decimal

from django.http import JsonResponse
from django.shortcuts import render
from django.utils import timezone
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_http_methods
from django.db.models import Sum
from django.db.models.functions import TruncDate, TruncMonth

from .models import TimeEntry


def home(request):
    """Render the home page with timer interface."""
    return render(request, 'home.html')


def dashboard(request):
    """Render the dashboard page with analytics."""
    return render(request, 'dashboard.html')


def require_auth(view_func):
    """Decorator to require Clerk authentication for API views."""
    def wrapper(request, *args, **kwargs):
        if not request.clerk_user_id:
            return JsonResponse({'error': 'Authentication required'}, status=401)
        return view_func(request, *args, **kwargs)
    return wrapper


@csrf_exempt
@require_http_methods(['POST'])
@require_auth
def save_time(request):
    """
    Save a time entry chunk.
    Expects JSON body with: minutes_spent, type (focus/short_break/long_break)
    """
    try:
        data = json.loads(request.body)
        minutes_spent = Decimal(str(data.get('minutes_spent', 0)))
        entry_type = data.get('type', 'focus')

        if minutes_spent <= 0:
            return JsonResponse({'error': 'minutes_spent must be positive'}, status=400)

        if entry_type not in ['focus', 'short_break', 'long_break']:
            return JsonResponse({'error': 'Invalid type'}, status=400)

        TimeEntry.objects.create(
            clerk_user_id=request.clerk_user_id,
            minutes_spent=minutes_spent,
            type=entry_type
        )

        return JsonResponse({'success': True})

    except (json.JSONDecodeError, ValueError) as e:
        return JsonResponse({'error': str(e)}, status=400)


@require_http_methods(['GET'])
@require_auth
def get_analytics(request):
    """
    Fetch aggregated analytics for the current user.
    Returns daily totals (last 30 days), monthly totals, and total by type.
    """
    user_id = request.clerk_user_id
    now = timezone.now()
    thirty_days_ago = now - timedelta(days=30)
    start_of_year = now.replace(month=1, day=1, hour=0, minute=0, second=0, microsecond=0)

    base_queryset = TimeEntry.objects.filter(clerk_user_id=user_id)

    # Daily totals for last 30 days (grouped by date)
    daily_data = (
        base_queryset
        .filter(created_at__gte=thirty_days_ago)
        .annotate(date=TruncDate('created_at'))
        .values('date', 'type')
        .annotate(total_minutes=Sum('minutes_spent'))
        .order_by('date')
    )

    # Monthly totals for current year
    monthly_data = (
        base_queryset
        .filter(created_at__gte=start_of_year)
        .annotate(month=TruncMonth('created_at'))
        .values('month', 'type')
        .annotate(total_minutes=Sum('minutes_spent'))
        .order_by('month')
    )

    # Total by type (all time)
    totals_by_type = (
        base_queryset
        .values('type')
        .annotate(total_minutes=Sum('minutes_spent'))
    )

    # Format the response
    daily = {}
    for entry in daily_data:
        date_str = entry['date'].isoformat()
        if date_str not in daily:
            daily[date_str] = {'focus': 0, 'short_break': 0, 'long_break': 0}
        daily[date_str][entry['type']] = float(entry['total_minutes'])

    monthly = {}
    for entry in monthly_data:
        month_str = entry['month'].strftime('%Y-%m')
        if month_str not in monthly:
            monthly[month_str] = {'focus': 0, 'short_break': 0, 'long_break': 0}
        monthly[month_str][entry['type']] = float(entry['total_minutes'])

    totals = {'focus': 0, 'short_break': 0, 'long_break': 0}
    for entry in totals_by_type:
        totals[entry['type']] = float(entry['total_minutes'])

    return JsonResponse({
        'daily': daily,
        'monthly': monthly,
        'totals': totals
    })

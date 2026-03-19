"""Views for the Pomodoro tracker app."""
import json
from datetime import timedelta, date
from decimal import Decimal

from django.http import JsonResponse
from django.shortcuts import render
from django.utils import timezone
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_http_methods
from django.db.models import Sum, F

from .models import UserProfile, FocusSession, DailyStats, Task


def home(request):
    """Render the home page with timer interface."""
    return render(request, 'home.html')


def dashboard(request):
    """Render the dashboard page with analytics."""
    return render(request, 'dashboard.html')


def leaderboard(request):
    """Render the leaderboard page."""
    return render(request, 'leaderboard.html')


def tasks_page(request):
    """Render the tasks page."""
    return render(request, 'tasks.html')


def require_auth(view_func):
    """Decorator to require Clerk authentication for API views."""
    def wrapper(request, *args, **kwargs):
        if not getattr(request, 'clerk_user_id', None):
            return JsonResponse({'error': 'Authentication required'}, status=401)
        return view_func(request, *args, **kwargs)
    return wrapper


def get_or_create_profile(request):
    """Get user profile, returns None if user needs to set username."""
    clerk_user_id = request.clerk_user_id
    try:
        return UserProfile.objects.get(clerk_user_id=clerk_user_id)
    except UserProfile.DoesNotExist:
        return None


# ==================== USER API ====================

@csrf_exempt
@require_http_methods(['GET', 'POST'])
@require_auth
def user_profile(request):
    """
    GET: Check if user has profile set up
    POST: Create/update user profile with username
    """
    if request.method == 'GET':
        profile = get_or_create_profile(request)
        if profile:
            return JsonResponse({
                'has_profile': True,
                'username': profile.username,
                'display_name': profile.display_name,
                'total_focus_minutes': float(profile.total_focus_minutes),
            })
        return JsonResponse({'has_profile': False})

    # POST - Create/update profile
    try:
        data = json.loads(request.body)
        username = data.get('username', '').strip().lower()
        display_name = data.get('display_name', '').strip()

        if not username:
            return JsonResponse({'error': 'Username is required'}, status=400)

        if len(username) < 3:
            return JsonResponse({'error': 'Username must be at least 3 characters'}, status=400)

        if len(username) > 100:
            return JsonResponse({'error': 'Username must be less than 100 characters'}, status=400)

        if not username.replace('_', '').replace('-', '').isalnum():
            return JsonResponse({'error': 'Username can only contain letters, numbers, underscores, and hyphens'}, status=400)

        # Check if username is taken by another user
        existing = UserProfile.objects.filter(username=username).exclude(clerk_user_id=request.clerk_user_id).first()
        if existing:
            return JsonResponse({'error': 'Username already taken'}, status=400)

        profile, created = UserProfile.objects.update_or_create(
            clerk_user_id=request.clerk_user_id,
            defaults={
                'username': username,
                'display_name': display_name or username,
            }
        )

        return JsonResponse({
            'success': True,
            'username': profile.username,
            'created': created
        })

    except json.JSONDecodeError:
        return JsonResponse({'error': 'Invalid JSON'}, status=400)


@require_http_methods(['GET'])
def check_username(request):
    """Check if a username is available."""
    username = request.GET.get('username', '').strip().lower()
    if not username:
        return JsonResponse({'available': False, 'error': 'Username required'})

    exists = UserProfile.objects.filter(username=username).exists()
    return JsonResponse({'available': not exists})


# ==================== TIME TRACKING API ====================

@csrf_exempt
@require_http_methods(['GET', 'POST'])
@require_auth
def save_time(request):
    """
    GET: Returns helpful info about this endpoint.
    POST: Save a time entry chunk.
    Updates FocusSession, DailyStats, and UserProfile totals.
    """
    if request.method == 'GET':
        return JsonResponse({
            'message': 'This endpoint only accepts POST requests',
            'usage': 'POST /api/time/ with JSON body: {"minutes_spent": number, "type": "focus|short_break|long_break"}',
            'example': {
                'method': 'POST',
                'endpoint': '/api/time/',
                'body': {'minutes_spent': 25.5, 'type': 'focus'},
                'headers': {'Authorization': 'Bearer <token>', 'Content-Type': 'application/json'}
            }
        }, status=200)

    # POST request handling
    try:
        # Get or create user profile
        profile = get_or_create_profile(request)
        if not profile:
            return JsonResponse({'error': 'Profile not set up. Please set username first.'}, status=400)

        data = json.loads(request.body)
        minutes_spent = Decimal(str(data.get('minutes_spent', 0)))
        entry_type = data.get('type', 'focus')

        if minutes_spent <= 0:
            return JsonResponse({'error': 'minutes_spent must be positive'}, status=400)

        if entry_type not in ['focus', 'short_break', 'long_break']:
            return JsonResponse({'error': 'Invalid type'}, status=400)

        today = timezone.now().date()

        # 1. Create FocusSession record
        FocusSession.objects.create(
            user=profile,
            minutes_spent=minutes_spent,
            type=entry_type,
            date=today
        )

        # 2. Update DailyStats (get_or_create for today)
        daily_stats, _ = DailyStats.objects.get_or_create(
            user=profile,
            date=today,
            defaults={
                'focus_minutes': 0,
                'short_break_minutes': 0,
                'long_break_minutes': 0
            }
        )

        # Update the appropriate field
        if entry_type == 'focus':
            daily_stats.focus_minutes = F('focus_minutes') + minutes_spent
        elif entry_type == 'short_break':
            daily_stats.short_break_minutes = F('short_break_minutes') + minutes_spent
        else:
            daily_stats.long_break_minutes = F('long_break_minutes') + minutes_spent
        daily_stats.save()

        # 3. Update UserProfile totals (for leaderboard)
        if entry_type == 'focus':
            profile.total_focus_minutes = F('total_focus_minutes') + minutes_spent
        elif entry_type == 'short_break':
            profile.total_short_break_minutes = F('total_short_break_minutes') + minutes_spent
        else:
            profile.total_long_break_minutes = F('total_long_break_minutes') + minutes_spent
        profile.save()

        return JsonResponse({'success': True})

    except (json.JSONDecodeError, ValueError) as e:
        return JsonResponse({'error': str(e)}, status=400)


@require_http_methods(['GET'])
@require_auth
def get_analytics(request):
    """
    Fetch aggregated analytics for the current user.
    Uses pre-aggregated DailyStats for fast queries.
    """
    profile = get_or_create_profile(request)
    if not profile:
        return JsonResponse({
            'daily': {},
            'monthly': {},
            'totals': {'focus': 0, 'short_break': 0, 'long_break': 0}
        })

    now = timezone.now()
    thirty_days_ago = (now - timedelta(days=30)).date()
    start_of_year = date(now.year, 1, 1)

    # Daily stats - directly from DailyStats table (fast!)
    daily_queryset = DailyStats.objects.filter(
        user=profile,
        date__gte=thirty_days_ago
    ).order_by('date')

    daily = {}
    for stat in daily_queryset:
        date_str = stat.date.isoformat()
        daily[date_str] = {
            'focus': float(stat.focus_minutes),
            'short_break': float(stat.short_break_minutes),
            'long_break': float(stat.long_break_minutes)
        }

    # Monthly stats - aggregate DailyStats by month
    monthly_queryset = DailyStats.objects.filter(
        user=profile,
        date__gte=start_of_year
    ).values('date__year', 'date__month').annotate(
        focus=Sum('focus_minutes'),
        short_break=Sum('short_break_minutes'),
        long_break=Sum('long_break_minutes')
    ).order_by('date__year', 'date__month')

    monthly = {}
    for stat in monthly_queryset:
        month_str = f"{stat['date__year']}-{stat['date__month']:02d}"
        monthly[month_str] = {
            'focus': float(stat['focus'] or 0),
            'short_break': float(stat['short_break'] or 0),
            'long_break': float(stat['long_break'] or 0)
        }

    # Totals - directly from UserProfile (instant!)
    profile.refresh_from_db()
    totals = {
        'focus': float(profile.total_focus_minutes),
        'short_break': float(profile.total_short_break_minutes),
        'long_break': float(profile.total_long_break_minutes)
    }

    return JsonResponse({
        'daily': daily,
        'monthly': monthly,
        'totals': totals
    })


# ==================== LEADERBOARD API ====================

@require_http_methods(['GET'])
def get_leaderboard(request):
    """
    Get top 50 users by total focus time.
    Super fast query thanks to denormalized total_focus_minutes.
    """
    top_users = UserProfile.objects.filter(
        total_focus_minutes__gt=0
    ).order_by('-total_focus_minutes')[:50].values(
        'username',
        'display_name',
        'total_focus_minutes'
    )

    leaderboard = []
    for i, user in enumerate(top_users, 1):
        leaderboard.append({
            'rank': i,
            'username': user['username'],
            'display_name': user['display_name'],
            'total_focus_minutes': float(user['total_focus_minutes']),
            'total_focus_hours': round(float(user['total_focus_minutes']) / 60, 1)
        })

    return JsonResponse({'leaderboard': leaderboard})


# ==================== TASK API ====================

@csrf_exempt
@require_http_methods(['GET', 'POST'])
@require_auth
def tasks_api(request):
    """
    GET: List user's tasks
    POST: Create a new task
    """
    profile = get_or_create_profile(request)
    if not profile:
        return JsonResponse({'error': 'Profile not set up'}, status=400)

    if request.method == 'GET':
        show_completed = request.GET.get('completed', 'false').lower() == 'true'

        tasks = Task.objects.filter(user=profile, is_completed=show_completed)

        if show_completed:
            tasks = tasks.order_by('-completed_at')
        else:
            tasks = tasks.order_by('deadline', '-priority', '-created_at')

        task_list = []
        for task in tasks:
            task_list.append({
                'id': task.id,
                'title': task.title,
                'description': task.description,
                'priority': task.priority,
                'deadline': task.deadline.isoformat() if task.deadline else None,
                'is_completed': task.is_completed,
                'completed_at': task.completed_at.isoformat() if task.completed_at else None,
                'created_at': task.created_at.isoformat()
            })

        return JsonResponse({'tasks': task_list})

    # POST - Create task
    try:
        data = json.loads(request.body)
        title = data.get('title', '').strip()

        if not title:
            return JsonResponse({'error': 'Title is required'}, status=400)

        deadline = data.get('deadline')
        if deadline:
            deadline = date.fromisoformat(deadline)

        task = Task.objects.create(
            user=profile,
            title=title,
            description=data.get('description', ''),
            priority=data.get('priority', 'medium'),
            deadline=deadline
        )

        return JsonResponse({
            'success': True,
            'task': {
                'id': task.id,
                'title': task.title,
                'priority': task.priority,
                'deadline': task.deadline.isoformat() if task.deadline else None,
                'created_at': task.created_at.isoformat()
            }
        })

    except (json.JSONDecodeError, ValueError) as e:
        return JsonResponse({'error': str(e)}, status=400)


@csrf_exempt
@require_http_methods(['PATCH', 'DELETE'])
@require_auth
def task_detail(request, task_id):
    """
    PATCH: Update task (mark complete, edit)
    DELETE: Delete task
    """
    profile = get_or_create_profile(request)
    if not profile:
        return JsonResponse({'error': 'Profile not set up'}, status=400)

    try:
        task = Task.objects.get(id=task_id, user=profile)
    except Task.DoesNotExist:
        return JsonResponse({'error': 'Task not found'}, status=404)

    if request.method == 'DELETE':
        task.delete()
        return JsonResponse({'success': True})

    # PATCH - Update task
    try:
        data = json.loads(request.body)

        if 'title' in data:
            task.title = data['title'].strip()

        if 'description' in data:
            task.description = data['description']

        if 'priority' in data:
            task.priority = data['priority']

        if 'deadline' in data:
            task.deadline = date.fromisoformat(data['deadline']) if data['deadline'] else None

        if 'is_completed' in data:
            task.is_completed = data['is_completed']
            if task.is_completed:
                task.completed_at = timezone.now()
            else:
                task.completed_at = None

        task.save()

        return JsonResponse({
            'success': True,
            'task': {
                'id': task.id,
                'title': task.title,
                'is_completed': task.is_completed,
                'completed_at': task.completed_at.isoformat() if task.completed_at else None
            }
        })

    except (json.JSONDecodeError, ValueError) as e:
        return JsonResponse({'error': str(e)}, status=400)

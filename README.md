# Pomodoro Tracker

A simple, lightweight Pomodoro timer and productivity tracker built with Django, Tailwind CSS and vanilla JavaScript.

## Features

- **Pomodoro Timer:** Work/break cycles with start/pause/reset controls.
- **Task Management:** Create, edit and track tasks tied to focus sessions.
- **Focus Sessions:** Record focused work sessions and associate them with tasks.
- **Daily Stats:** View daily summaries of focus time and completed sessions.
- **Leaderboard:** Compare productivity across users (local leaderboard using stored stats).
- **User Profiles:** Basic profile support to persist user-specific stats and preferences.
- **Responsive UI:** Tailwind CSS based responsive frontend and lightweight JS for timer logic.

## Tech Stack

- **Backend:** Python 3, Django
- **Database:** SQLite (development). Easily switchable to PostgreSQL for production.
- **Frontend:** Tailwind CSS, vanilla JavaScript (static/js/timer.js, static/js/dashboard.js)
- **Build tools:** Node/npm for Tailwind/PostCSS build (optional for development)

## Architecture Overview

The project follows a standard Django layout:

- `pomodoro_tracker/` — Django project settings and WSGI entrypoint.
- `tracker/` — Primary Django app containing models, views, urls, templates, and middleware.
- `templates/` — HTML templates: `base.html`, `dashboard.html`, `home.html`, `leaderboard.html`, `tasks.html`.
- `static/` — CSS and JS assets. Tailwind input and compiled output live in `static/css/`.
- `db.sqlite3` — Default development database file.

Key models (see `tracker/models.py` and migrations):

- `Task` — Represents a user task.
- `FocusSession` — Stores a pomodoro session instance (duration, task, timestamps).
- `DailyStats` — Aggregated per-day statistics for users.
- `UserProfile` — Extended user data and preferences.

The frontend timer is implemented in `static/js/timer.js` and communicates with the backend where sessions and stats are persisted via Django views in `tracker/views.py`.

## Project Structure

```
.
├─ db.sqlite3
├─ manage.py
├─ pomodoro_tracker/        # Django project settings
├─ tracker/                 # Main app (models, views, urls)
├─ static/
│  ├─ css/                  # input.css, output.css, Tailwind outputs
│  └─ js/                   # dashboard.js, timer.js
└─ templates/               # HTML templates
```

## Getting Started (Development)

Prerequisites:

- Python 3.10+ (or compatible)
- Node.js & npm (optional, for rebuilding Tailwind assets)

Quick start:

```bash
# create and activate virtual environment (Windows)
python -m venv venv
venv\Scripts\activate

# install Python deps
pip install -r requirements.txt

# (optional) install frontend deps and build Tailwind
npm install
# example Tailwind build (if you modify styles):
npx tailwindcss -c tailwind.config.js -i ./static/css/input.css -o ./static/css/output.css --minify

# apply database migrations
python manage.py migrate

# create an admin user (optional)
python manage.py createsuperuser

# start the development server
python manage.py runserver

# open http://127.0.0.1:8000/ in your browser
```

Notes:

- The project ships with SQLite configured by default in `settings.py`. For production switch to PostgreSQL and set appropriate `DATABASES` settings.
- Set `SECRET_KEY`, `DEBUG`, and `ALLOWED_HOSTS` via environment variables or a secure settings mechanism before deploying.

## Usage

- Visit the home page to start using the timer.
- Create tasks on the Tasks page, then start Pomodoro sessions from the dashboard.
- Completed focus sessions will update daily stats and the leaderboard.

## Deployment

For production consider:

- Using PostgreSQL or another production-ready DB.
- Running behind a WSGI server such as `gunicorn` (Linux) or `waitress` (Windows).
- Serving static files via CDN or web server (Nginx) after running `python manage.py collectstatic`.
- Setting `DEBUG = False` and configuring `ALLOWED_HOSTS` and secure `SECRET_KEY`.

Example (Linux):

```bash
pip install gunicorn
gunicorn pomodoro_tracker.wsgi:application --bind 0.0.0.0:8000
```

## Tests

There are no automated tests included in this template. Add Django unit tests under `tracker/tests.py` and run:

```bash
python manage.py test
```

## Contributing

- Fork the repository and create a feature branch.
- Open a pull request with a clear description of changes.
- Add tests for new features where appropriate.

## Roadmap / Ideas

- OAuth / social authentication
- Sync across devices using a user account and API
- Exportable session history and CSV/JSON reports
- Mobile-first UI improvements and service-worker offline support

## License

This project is provided under the MIT License — update as needed.

## Contact

If you'd like to collaborate or have questions, open an issue or pull request on the repository.

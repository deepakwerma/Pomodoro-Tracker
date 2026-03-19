/**
 * Pomodoro Timer with Time Tracking
 * Tracks actual seconds spent and sends to backend on pause/reset
 */

class PomodoroTimer {
  constructor() {
    // Timer state
    this.isRunning = false;
    this.currentMode = "focus";
    this.remainingSeconds = 25 * 60;
    this.intervalId = null;

    // Time tracking
    this.accumulatedSeconds = 0;

    // Default durations (in minutes)
    this.durations = {
      focus: 25,
      short_break: 5,
      long_break: 15,
    };

    // Mode labels
    this.modeLabels = {
      focus: "Focus Time",
      short_break: "Short Break",
      long_break: "Long Break",
    };

    // Load saved settings
    this.loadSettings();

    // DOM elements
    this.timerDisplay = document.getElementById("timer-display");
    this.timerTime = document.getElementById("timer-time");
    this.timerModeLabel = document.getElementById("timer-mode-label");
    this.startPauseBtn = document.getElementById("start-pause-btn");
    this.resetBtn = document.getElementById("reset-btn");
    this.modeButtons = document.querySelectorAll(".mode-btn");
    this.customMinutesInput = document.getElementById("custom-minutes");
    this.setCustomBtn = document.getElementById("set-custom-btn");
    this.sessionInfo = document.getElementById("session-info");
    this.trackedTimeDisplay = document.getElementById("tracked-time");
    this.authRequired = document.getElementById("auth-required");

    // Bind events
    this.bindEvents();

    // Initial render
    this.updateDisplay();
  }

  loadSettings() {
    const saved = localStorage.getItem("pomodoroSettings");
    if (saved) {
      const settings = JSON.parse(saved);
      this.durations.focus = settings.focus || 25;
      this.durations.short_break = settings.shortBreak || 5;
      this.durations.long_break = settings.longBreak || 15;
    }
    this.remainingSeconds = this.durations[this.currentMode] * 60;
  }

  bindEvents() {
    // Start/Pause button
    this.startPauseBtn.addEventListener("click", () => this.toggleTimer());

    // Reset button
    this.resetBtn.addEventListener("click", () => this.reset());

    // Mode buttons
    this.modeButtons.forEach((btn) => {
      btn.addEventListener("click", (e) => {
        const mode = e.target.dataset.mode;
        this.switchMode(mode);
      });
    });

    // Custom duration
    this.setCustomBtn.addEventListener("click", () => {
      const minutes = parseInt(this.customMinutesInput.value);
      if (minutes > 0 && minutes <= 120) {
        this.setCustomDuration(minutes);
      }
    });

    // Listen for settings changes
    window.addEventListener("settingsChanged", (e) => {
      this.durations.focus = e.detail.focus;
      this.durations.short_break = e.detail.shortBreak;
      this.durations.long_break = e.detail.longBreak;

      // Update current timer if not running
      if (!this.isRunning) {
        this.remainingSeconds = this.durations[this.currentMode] * 60;
        this.updateDisplay();
      }
    });

    // Check auth state when Clerk loads
    this.checkAuthState();
  }

  checkAuthState() {
    // Wait for Clerk to be ready
    const checkClerk = setInterval(() => {
      if (window.clerkInstance) {
        clearInterval(checkClerk);
        if (window.clerkInstance.user) {
          this.sessionInfo.style.display = "block";
          this.authRequired.style.display = "none";
        } else {
          this.sessionInfo.style.display = "none";
          this.authRequired.style.display = "block";
        }
      }
    }, 100);

    // Stop checking after 5 seconds
    setTimeout(() => clearInterval(checkClerk), 5000);
  }

  toggleTimer() {
    if (this.isRunning) {
      this.pause();
    } else {
      this.start();
    }
  }

  start() {
    if (this.remainingSeconds <= 0) return;

    this.isRunning = true;
    this.startPauseBtn.textContent = "Pause";
    this.startPauseBtn.classList.remove("start");
    this.startPauseBtn.classList.add("pause");

    this.intervalId = setInterval(() => {
      this.remainingSeconds--;
      this.accumulatedSeconds++;
      this.updateDisplay();
      this.updateTrackedDisplay();

      if (this.remainingSeconds <= 0) {
        this.timerComplete();
      }
    }, 1000);
  }

  pause() {
    this.isRunning = false;
    this.startPauseBtn.textContent = "Start";
    this.startPauseBtn.classList.remove("pause");
    this.startPauseBtn.classList.add("start");

    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }

    // Send accumulated time to backend
    this.sendTimeToBackend();
  }

  reset() {
    // Pause first if running
    if (this.isRunning) {
      this.isRunning = false;
      if (this.intervalId) {
        clearInterval(this.intervalId);
        this.intervalId = null;
      }
    }

    // Send accumulated time before reset
    this.sendTimeToBackend();

    // Reset timer
    this.remainingSeconds = this.durations[this.currentMode] * 60;
    this.startPauseBtn.textContent = "Start";
    this.startPauseBtn.classList.remove("pause");
    this.startPauseBtn.classList.add("start");
    this.updateDisplay();
  }

  switchMode(mode) {
    // Save current time if running
    if (this.isRunning) {
      this.pause();
    } else if (this.accumulatedSeconds > 0) {
      // Send any accumulated time even if paused
      this.sendTimeToBackend();
    }

    // Update mode
    this.currentMode = mode;
    this.remainingSeconds = this.durations[mode] * 60;

    // Update UI
    this.modeButtons.forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.mode === mode);
    });

    this.timerDisplay.className = "timer-display " + mode;
    this.timerModeLabel.textContent = this.modeLabels[mode];
    this.updateDisplay();
  }

  setCustomDuration(minutes) {
    if (this.isRunning) {
      this.pause();
    }

    this.remainingSeconds = minutes * 60;
    this.updateDisplay();
    this.customMinutesInput.value = "";
  }

  timerComplete() {
    this.pause();

    // Play notification sound (browser notification could be added here)
    this.playNotification();

    // Show alert
    const modeLabel = this.modeLabels[this.currentMode];
    alert(`${modeLabel} complete!`);
  }

  playNotification() {
    // Create a simple beep sound
    try {
      const audioContext = new (
        window.AudioContext || window.webkitAudioContext
      )();
      const oscillator = audioContext.createOscillator();
      const gainNode = audioContext.createGain();

      oscillator.connect(gainNode);
      gainNode.connect(audioContext.destination);

      oscillator.frequency.value = 800;
      oscillator.type = "sine";
      gainNode.gain.value = 0.3;

      oscillator.start();
      setTimeout(() => oscillator.stop(), 200);
    } catch (e) {
      // Audio not supported
    }
  }

  updateDisplay() {
    const minutes = Math.floor(this.remainingSeconds / 60);
    const seconds = this.remainingSeconds % 60;
    this.timerTime.textContent = `${minutes.toString().padStart(2, "0")}:${seconds.toString().padStart(2, "0")}`;
  }

  updateTrackedDisplay() {
    this.trackedTimeDisplay.textContent = this.accumulatedSeconds;
  }

  async sendTimeToBackend() {
    if (this.accumulatedSeconds <= 0) return;

    // Check if user is authenticated
    if (!window.clerkInstance || !window.clerkInstance.user) {
      console.log("Not authenticated, time not saved");
      this.accumulatedSeconds = 0;
      this.updateTrackedDisplay();
      return;
    }

    const minutesSpent = this.accumulatedSeconds / 60;
    const secondsToSend = this.accumulatedSeconds;

    // Reset accumulator immediately to prevent duplicate sends
    this.accumulatedSeconds = 0;
    this.updateTrackedDisplay();

    try {
      // Get the session token
      const token = await window.clerkInstance.session.getToken();

      const response = await fetch("/api/time/", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          minutes_spent: minutesSpent.toFixed(2),
          type: this.currentMode,
        }),
      });

      if (!response.ok) {
        throw new Error("Failed to save time");
      }

      console.log(
        `Saved ${secondsToSend} seconds (${minutesSpent.toFixed(2)} minutes) of ${this.currentMode}`,
      );
    } catch (error) {
      console.error("Error saving time:", error);
      // Restore accumulated seconds on error
      this.accumulatedSeconds = secondsToSend;
      this.updateTrackedDisplay();
    }
  }
}

// Initialize timer when DOM is ready
document.addEventListener("DOMContentLoaded", () => {
  window.pomodoroTimer = new PomodoroTimer();
});

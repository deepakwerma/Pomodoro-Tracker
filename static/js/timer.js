/**
 * Pomodoro Timer with Circular Progress Ring
 * Features: 4 cycles, session indicators, skip, progress animation
 */

class PomodoroTimer {
  constructor() {
    // Timer state
    this.isRunning = false;
    this.currentMode = "focus";
    this.remainingSeconds = 25 * 60;
    this.totalSeconds = 25 * 60;
    this.intervalId = null;
    this.hasBeenStarted = false; // Track if timer has been started in current session

    // Rounds tracking
    this.currentRound = 1;
    this.totalRounds = 4;

    // Time tracking for backend
    this.accumulatedSeconds = 0;

    // Default durations (in minutes)
    this.durations = {
      focus: 25,
      short_break: 5,
      long_break: 20,
    };

    // Settings
    this.notificationSound = "medium";
    this.notificationsEnabled = true;
    this.autostartEnabled = false;

    // Mode labels (simplified)
    this.modeLabels = {
      focus: "Focus",
      short_break: "Break",
      long_break: "Break",
    };

    // Progress ring constants
    this.circumference = 2 * Math.PI * 150; // 942.48 (r=150)

    // Load saved settings
    this.loadSettings();

    // DOM elements
    this.timerTime = document.getElementById("timer-time");
    this.timerModeLabel = document.getElementById("timer-mode-label");
    this.timerProgress = document.getElementById("timer-progress");
    this.timerCircleContainer = document.querySelector(".timer-circle-container");
    this.timerInner = document.querySelector(".timer-inner");
    this.startPauseBtn = document.getElementById("start-pause-btn");
    this.resetBtn = document.getElementById("reset-btn");
    this.skipBtn = document.getElementById("skip-btn");
    this.playIcon = document.getElementById("play-icon");
    this.pauseIcon = document.getElementById("pause-icon");
    this.sessionInfo = document.getElementById("session-info");
    this.trackedTimeDisplay = document.getElementById("tracked-time");
    this.authRequired = document.getElementById("auth-required");
    this.sessionsDisplay = document.getElementById("sessions-display");
    this.sessionIndicators = document.getElementById("session-indicators");
    this.isEditingTimer = false;

    // Bind events
    this.bindEvents();

    // Initial render
    this.updateDisplay();
    this.updateProgressRing();
    this.updateSessionIndicators();
    this.updateSessionsDisplay();
  }

  loadSettings() {
    const saved = localStorage.getItem("pomodoroSettings");
    if (saved) {
      const settings = JSON.parse(saved);
      this.durations.focus = settings.focus || 25;
      this.durations.short_break = settings.shortBreak || 5;
      this.durations.long_break = settings.longBreak || 20;
      this.totalRounds = settings.rounds || 4;
      this.notificationSound = settings.notificationSound || "medium";
      this.notificationsEnabled = settings.notifications !== false;
      this.autostartEnabled = settings.autostart || false;
    }
    this.remainingSeconds = this.durations[this.currentMode] * 60;
    this.totalSeconds = this.remainingSeconds;
  }

  bindEvents() {
    // Start/Pause button
    this.startPauseBtn.addEventListener("click", () => this.toggleTimer());

    // Reset button
    this.resetBtn.addEventListener("click", () => this.reset());

    // Skip button
    if (this.skipBtn) {
      this.skipBtn.addEventListener("click", () => this.skip());
    }

    // Double-click on timer to customize duration inline
    this.timerTime.addEventListener("dblclick", () => this.startTimerEdit());

    // R key for Reset
    document.addEventListener("keydown", (e) => {
      if (e.code === "KeyR" &&
          !["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement.tagName)) {
        e.preventDefault();
        this.reset();
      }
    });

    // Space key for Start/Pause
    document.addEventListener("keydown", (e) => {
      if (e.code === "Space" &&
          !["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement.tagName)) {
        e.preventDefault();
        this.toggleTimer();
      }
    });

    // Listen for settings changes
    window.addEventListener("settingsChanged", (e) => {
      this.durations.focus = e.detail.focus;
      this.durations.short_break = e.detail.shortBreak;
      this.durations.long_break = e.detail.longBreak;
      this.totalRounds = e.detail.rounds || 4;
      this.notificationSound = e.detail.notificationSound || "medium";
      this.notificationsEnabled = e.detail.notifications !== false;
      this.autostartEnabled = e.detail.autostart || false;

      // Update current timer if not running
      if (!this.isRunning) {
        this.remainingSeconds = this.durations[this.currentMode] * 60;
        this.totalSeconds = this.remainingSeconds;
        this.updateDisplay();
        this.updateProgressRing();
      }
      this.updateSessionIndicators();
      this.updateSessionsDisplay();
    });

    // Check auth state when Clerk loads
    this.checkAuthState();
  }

  checkAuthState() {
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
    this.hasBeenStarted = true; // Mark that timer has been started
    this.updatePlayPauseIcon();
    this.startPauseBtn.classList.add("running");

    this.intervalId = setInterval(() => {
      this.remainingSeconds--;
      this.accumulatedSeconds++;
      this.updateDisplay();
      this.updateProgressRing();
      this.updateTrackedDisplay();

      if (this.remainingSeconds <= 0) {
        this.timerComplete();
      }
    }, 1000);
  }

  pause() {
    this.isRunning = false;
    this.updatePlayPauseIcon();
    this.startPauseBtn.classList.remove("running");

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

    // Reset timer and allow editing again
    this.hasBeenStarted = false;
    this.remainingSeconds = this.durations[this.currentMode] * 60;
    this.totalSeconds = this.remainingSeconds;
    this.updatePlayPauseIcon();
    this.startPauseBtn.classList.remove("running");
    this.updateDisplay();
    this.updateProgressRing();
  }

  skip() {
    // Send any accumulated time
    if (this.isRunning) {
      this.pause();
    } else if (this.accumulatedSeconds > 0) {
      this.sendTimeToBackend();
    }

    // Determine next mode
    if (this.currentMode === "focus") {
      if (this.currentRound >= this.totalRounds) {
        // Skip to long break
        this.switchMode("long_break");
      } else {
        // Skip to short break
        this.switchMode("short_break");
      }
    } else {
      // Coming back from break
      if (this.currentMode === "short_break") {
        this.currentRound++;
      } else if (this.currentMode === "long_break") {
        this.currentRound = 1;
      }
      this.switchMode("focus");
    }

    this.updateSessionIndicators();
    this.updateSessionsDisplay();
  }

  switchMode(mode) {
    // Save current time if running
    if (this.isRunning) {
      this.pause();
    } else if (this.accumulatedSeconds > 0) {
      this.sendTimeToBackend();
    }

    // Update mode and allow editing again
    this.currentMode = mode;
    this.hasBeenStarted = false;
    this.remainingSeconds = this.durations[mode] * 60;
    this.totalSeconds = this.remainingSeconds;

    // Update progress ring color class (SVG needs setAttribute, not className)
    this.timerProgress.setAttribute("class", "timer-circle-fill " + mode);

    this.timerModeLabel.textContent = this.modeLabels[mode];
    this.updateDisplay();
    this.updateProgressRing();
  }

  setCustomDuration(minutes) {
    if (this.isRunning) {
      this.pause();
    }

    this.remainingSeconds = minutes * 60;
    this.totalSeconds = this.remainingSeconds;
    this.updateDisplay();
    this.updateProgressRing();
  }

  startTimerEdit() {
    // Only allow editing if timer hasn't been started yet in this session
    if (this.hasBeenStarted || this.isEditingTimer) return;
    this.isEditingTimer = true;

    // Get current minutes and seconds
    const minutes = Math.floor(this.remainingSeconds / 60);
    const seconds = this.remainingSeconds % 60;

    // Create wrapper div
    const wrapper = document.createElement("div");
    wrapper.className = "timer-edit-wrapper";

    // Create minutes input
    const minutesInput = document.createElement("input");
    minutesInput.type = "text";
    minutesInput.className = "timer-time-input";
    minutesInput.inputMode = "numeric";
    minutesInput.value = minutes.toString().padStart(2, "0");
    minutesInput.placeholder = "MM";
    minutesInput.maxLength = "3";

    // Create separator
    const separator = document.createElement("div");
    separator.className = "timer-separator";
    separator.textContent = ":";

    // Create seconds input
    const secondsInput = document.createElement("input");
    secondsInput.type = "text";
    secondsInput.className = "timer-time-input";
    secondsInput.inputMode = "numeric";
    secondsInput.value = seconds.toString().padStart(2, "0");
    secondsInput.placeholder = "SS";
    secondsInput.maxLength = "2";

    // Append to wrapper
    wrapper.appendChild(minutesInput);
    wrapper.appendChild(separator);
    wrapper.appendChild(secondsInput);

    // Replace timer display with wrapper
    this.timerTime.replaceWith(wrapper);

    // Focus on minutes input
    minutesInput.focus();
    minutesInput.select();

    // Handle minutes input key events
    minutesInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        this.confirmTimerEdit(wrapper, minutesInput, secondsInput);
      } else if (e.key === "Escape") {
        e.preventDefault();
        this.cancelTimerEdit(wrapper);
      } else if (e.key === "Tab") {
        e.preventDefault();
        secondsInput.focus();
        secondsInput.select();
      }
    });

    // Allow only numbers in minutes input
    minutesInput.addEventListener("input", (e) => {
      e.target.value = e.target.value.replace(/[^0-9]/g, "").slice(0, 3);
      const val = parseInt(e.target.value) || 0;
      if (val > 240) e.target.value = "240"; // Max 4 hours (240 minutes)
      // Auto-move to seconds if 3 digits entered
      if (e.target.value.length === 3) {
        secondsInput.focus();
        secondsInput.select();
      }
    });

    // Handle seconds input key events
    secondsInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        this.confirmTimerEdit(wrapper, minutesInput, secondsInput);
      } else if (e.key === "Escape") {
        e.preventDefault();
        this.cancelTimerEdit(wrapper);
      } else if (e.key === "Shift+Tab" || (e.shiftKey && e.key === "Tab")) {
        e.preventDefault();
        minutesInput.focus();
        minutesInput.select();
      }
    });

    // Allow only numbers in seconds input
    secondsInput.addEventListener("input", (e) => {
      e.target.value = e.target.value.replace(/[^0-9]/g, "").slice(0, 2);
      const val = parseInt(e.target.value) || 0;
      if (val > 59) e.target.value = "59";
    });

    // Handle blur (click outside)
    const handleBlur = () => {
      // Delay to allow other listeners to complete
      setTimeout(() => {
        if (this.isEditingTimer) {
          this.confirmTimerEdit(wrapper, minutesInput, secondsInput);
        }
      }, 0);
    };

    wrapper.addEventListener("blur", handleBlur, true);
  }

  confirmTimerEdit(wrapper, minutesInput, secondsInput) {
    if (!this.isEditingTimer) return;
    this.isEditingTimer = false;

    const minutes = parseInt(minutesInput.value) || 0;
    const seconds = parseInt(secondsInput.value) || 0;

    // Convert to total seconds and validate
    const totalSeconds = minutes * 60 + seconds;
    if (totalSeconds > 0) { // Allow any duration
      this.remainingSeconds = totalSeconds;
      this.totalSeconds = totalSeconds;
      this.updateDisplay();
      this.updateProgressRing();
    }

    // Recreate timer display
    const newTimerDisplay = document.createElement("div");
    newTimerDisplay.id = "timer-time";
    newTimerDisplay.className = "timer-time";
    const mins = Math.floor(this.remainingSeconds / 60);
    const secs = this.remainingSeconds % 60;
    newTimerDisplay.textContent = `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
    wrapper.replaceWith(newTimerDisplay);
    this.timerTime = newTimerDisplay;

    // Re-attach double-click listener
    this.timerTime.addEventListener("dblclick", () => this.startTimerEdit());
  }

  cancelTimerEdit(wrapper) {
    if (!this.isEditingTimer) return;
    this.isEditingTimer = false;

    // Recreate timer display with current time
    const newTimerDisplay = document.createElement("div");
    newTimerDisplay.id = "timer-time";
    newTimerDisplay.className = "timer-time";
    const minutes = Math.floor(this.remainingSeconds / 60);
    const seconds = this.remainingSeconds % 60;
    newTimerDisplay.textContent = `${minutes.toString().padStart(2, "0")}:${seconds.toString().padStart(2, "0")}`;
    wrapper.replaceWith(newTimerDisplay);
    this.timerTime = newTimerDisplay;

    // Re-attach double-click listener
    this.timerTime.addEventListener("dblclick", () => this.startTimerEdit());
  }

  timerComplete() {
    this.pause();

    // Play notification sound
    this.playNotification();

    // Determine next mode
    const modeLabel = this.modeLabels[this.currentMode];

    if (this.currentMode === "focus") {
      if (this.currentRound >= this.totalRounds) {
        // All rounds complete - take long break
        this.showNotification(`${modeLabel} complete! Time for a long break.`);
        this.switchMode("long_break");
        if (this.autostartEnabled) {
          this.start();
        }
        // Don't reset currentRound yet - so all dots show as completed
      } else {
        // Short break after focus
        this.showNotification(`${modeLabel} complete! Take a short break.`);
        this.switchMode("short_break");
        if (this.autostartEnabled) {
          this.start();
        }
      }
    } else {
      // Coming back from break
      if (this.currentMode === "short_break") {
        // Increment round after short break
        this.currentRound++;
      } else if (this.currentMode === "long_break") {
        // Reset rounds after long break
        this.currentRound = 1;
      }
      this.showNotification(`Break over! Time to focus.`);
      this.switchMode("focus");
      if (this.autostartEnabled) {
        this.start();
      }
    }

    this.updateSessionIndicators();
    this.updateSessionsDisplay();
  }

  showNotification(message) {
    if (this.notificationsEnabled && "Notification" in window) {
      if (Notification.permission === "granted") {
        new Notification("Pomodoro Focus", { body: message });
      } else if (Notification.permission !== "denied") {
        Notification.requestPermission();
      }
    }
  }

  playNotification() {
    if (!this.notificationsEnabled) return;

    if (window.NotificationSound) {
      window.NotificationSound.play(this.notificationSound);
    }
  }

  updateDisplay() {
    const minutes = Math.floor(this.remainingSeconds / 60);
    const seconds = this.remainingSeconds % 60;
    const timeString = `${minutes.toString().padStart(2, "0")}:${seconds.toString().padStart(2, "0")}`;

    // Only update if we're not currently editing
    if (!this.isEditingTimer && this.timerTime) {
      this.timerTime.textContent = timeString;
    }

    // Update document title
    document.title = `${timeString} - ${this.modeLabels[this.currentMode]}`;
  }

  updateProgressRing() {
    // Calculate progress (0 to 1)
    const progress = this.remainingSeconds / this.totalSeconds;
    // stroke-dashoffset: 0 = full circle, circumference = empty circle
    const offset = this.circumference * (1 - progress);
    this.timerProgress.style.strokeDashoffset = offset;
  }

  updatePlayPauseIcon() {
    if (this.isRunning) {
      this.playIcon.style.display = "none";
      this.pauseIcon.style.display = "block";
    } else {
      this.playIcon.style.display = "block";
      this.pauseIcon.style.display = "none";
    }
  }

  updateSessionIndicators() {
    // Clear and rebuild session indicators
    this.sessionIndicators.innerHTML = "";

    for (let i = 1; i <= this.totalRounds; i++) {
      const dot = document.createElement("div");
      dot.className = "session-dot";

      if (this.currentMode === "long_break") {
        // During long break, all rounds are completed
        dot.classList.add("completed");
      } else if (i < this.currentRound) {
        // Previous rounds are completed
        dot.classList.add("completed");
      } else if (i === this.currentRound) {
        if (this.currentMode === "focus") {
          // Currently in focus mode
          dot.classList.add("current");
        } else {
          // In short break, current round is completed
          dot.classList.add("completed");
        }
      }
      // Remaining dots stay default (empty)

      this.sessionIndicators.appendChild(dot);
    }
  }

  updateSessionsDisplay() {
    if (this.sessionsDisplay) {
      this.sessionsDisplay.innerHTML = `<strong>${this.currentRound}</strong> of <strong>${this.totalRounds}</strong> sessions`;
    }
  }

  updateTrackedDisplay() {
    if (this.trackedTimeDisplay) {
      this.trackedTimeDisplay.textContent = this.accumulatedSeconds;
    }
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

  // Request notification permission
  if ("Notification" in window && Notification.permission === "default") {
    Notification.requestPermission();
  }
});

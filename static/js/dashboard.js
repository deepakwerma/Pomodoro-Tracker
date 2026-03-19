/**
 * Dashboard Analytics with Chart.js
 */

class Dashboard {
  constructor() {
    this.dailyChart = null;
    this.monthlyChart = null;

    this.authRequired = document.getElementById("auth-required");
    this.dashboardContent = document.getElementById("dashboard-content");
    this.loading = document.getElementById("loading");

    // Chart.js default dark theme config
    Chart.defaults.color = "#aaa";
    Chart.defaults.borderColor = "#2a2a4e";

    this.init();
  }

  async init() {
    // Wait for Clerk to be ready
    await this.waitForClerk();

    if (window.clerkInstance && window.clerkInstance.user) {
      this.authRequired.style.display = "none";
      this.dashboardContent.style.display = "block";
      await this.loadAnalytics();
    } else {
      this.loading.style.display = "none";
      this.authRequired.style.display = "block";
    }
  }

  waitForClerk() {
    return new Promise((resolve) => {
      const check = setInterval(() => {
        if (window.clerkInstance) {
          clearInterval(check);
          resolve();
        }
      }, 100);

      // Timeout after 5 seconds
      setTimeout(() => {
        clearInterval(check);
        resolve();
      }, 5000);
    });
  }

  async loadAnalytics() {
    try {
      const token = await window.clerkInstance.session.getToken();

      const response = await fetch("/api/analytics/", {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!response.ok) {
        throw new Error("Failed to fetch analytics");
      }

      const data = await response.json();
      this.loading.style.display = "none";
      this.renderAnalytics(data);
    } catch (error) {
      console.error("Error loading analytics:", error);
      this.loading.innerHTML =
        "<p>Error loading analytics. Please try again.</p>";
    }
  }

  renderAnalytics(data) {
    // Update total stats
    document.getElementById("total-focus").textContent = Math.round(
      data.totals.focus || 0,
    );
    document.getElementById("total-short-break").textContent = Math.round(
      data.totals.short_break || 0,
    );
    document.getElementById("total-long-break").textContent = Math.round(
      data.totals.long_break || 0,
    );

    // Render charts
    this.renderDailyChart(data.daily);
    this.renderMonthlyChart(data.monthly);
  }

  renderDailyChart(dailyData) {
    const ctx = document.getElementById("daily-chart").getContext("2d");

    // Generate last 30 days
    const dates = [];
    const focusData = [];
    const shortBreakData = [];
    const longBreakData = [];

    for (let i = 29; i >= 0; i--) {
      const date = new Date();
      date.setDate(date.getDate() - i);
      const dateStr = date.toISOString().split("T")[0];
      dates.push(dateStr.slice(5)); // MM-DD format

      const dayData = dailyData[dateStr] || {
        focus: 0,
        short_break: 0,
        long_break: 0,
      };
      focusData.push(Math.round(dayData.focus));
      shortBreakData.push(Math.round(dayData.short_break));
      longBreakData.push(Math.round(dayData.long_break));
    }

    this.dailyChart = new Chart(ctx, {
      type: "line",
      data: {
        labels: dates,
        datasets: [
          {
            label: "Focus",
            data: focusData,
            borderColor: "#e94560",
            backgroundColor: "rgba(233, 69, 96, 0.1)",
            fill: true,
            tension: 0.3,
          },
          {
            label: "Short Break",
            data: shortBreakData,
            borderColor: "#4ade80",
            backgroundColor: "rgba(74, 222, 128, 0.1)",
            fill: true,
            tension: 0.3,
          },
          {
            label: "Long Break",
            data: longBreakData,
            borderColor: "#fbbf24",
            backgroundColor: "rgba(251, 191, 36, 0.1)",
            fill: true,
            tension: 0.3,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            position: "top",
          },
        },
        scales: {
          y: {
            beginAtZero: true,
            title: {
              display: true,
              text: "Minutes",
            },
          },
        },
      },
    });
  }

  renderMonthlyChart(monthlyData) {
    const ctx = document.getElementById("monthly-chart").getContext("2d");

    // Generate months for current year
    const months = [];
    const focusData = [];
    const shortBreakData = [];
    const longBreakData = [];

    const currentYear = new Date().getFullYear();
    const monthNames = [
      "Jan",
      "Feb",
      "Mar",
      "Apr",
      "May",
      "Jun",
      "Jul",
      "Aug",
      "Sep",
      "Oct",
      "Nov",
      "Dec",
    ];

    for (let i = 0; i < 12; i++) {
      const monthStr = `${currentYear}-${(i + 1).toString().padStart(2, "0")}`;
      months.push(monthNames[i]);

      const monthData = monthlyData[monthStr] || {
        focus: 0,
        short_break: 0,
        long_break: 0,
      };
      focusData.push(Math.round(monthData.focus));
      shortBreakData.push(Math.round(monthData.short_break));
      longBreakData.push(Math.round(monthData.long_break));
    }

    this.monthlyChart = new Chart(ctx, {
      type: "bar",
      data: {
        labels: months,
        datasets: [
          {
            label: "Focus",
            data: focusData,
            backgroundColor: "#e94560",
          },
          {
            label: "Short Break",
            data: shortBreakData,
            backgroundColor: "#4ade80",
          },
          {
            label: "Long Break",
            data: longBreakData,
            backgroundColor: "#fbbf24",
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            position: "top",
          },
        },
        scales: {
          y: {
            beginAtZero: true,
            title: {
              display: true,
              text: "Minutes",
            },
          },
        },
      },
    });
  }
}

// Initialize dashboard when DOM is ready
document.addEventListener("DOMContentLoaded", () => {
  window.dashboard = new Dashboard();
});

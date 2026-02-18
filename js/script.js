if (!localStorage.getItem("leaveBalance")) {
  const defaultBalance = window.LEAVE_LIMITS;

  localStorage.setItem("leaveBalance", JSON.stringify(defaultBalance));
}

window.eventsData = [];

document.addEventListener("DOMContentLoaded", function () {
  window.renderEvents = function (containerSelector, filterValue, isUpcoming) {
    const listContainer = document.querySelector(containerSelector);

    listContainer.innerHTML = "";

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    let filteredData = window.eventsData.filter((item) => {
      const eventDate = new Date(item.start);
      eventDate.setHours(0, 0, 0, 0);

      const timeframeMatch = isUpcoming
        ? eventDate >= today
        : eventDate < today;

      if (filterValue === "all") return true;
      return item.type === (filterValue === "holidays" ? "holiday" : "leave");
    });

    filteredData.sort((a, b) => {
      return isUpcoming
        ? new Date(a.start) - new Date(b.start)
        : new Date(b.start) - new Date(a.start);
    });

    filteredData.forEach((item) => {
      const date = new Date(item.start);
      const options = { day: "2-digit", month: "short", year: "numeric" };
      const formattedDate = date.toLocaleDateString("en-GB", options);
      const dayName = date.toLocaleDateString("en-US", { weekday: "long" });

      const displayReason = item.reason || "";
      const displayTitle = item.title + (item.isHalfDay ? " (Half Day)" : "");

      const itemHtml = `
        <div class="list-item">
          <div class="list-item__date">${formattedDate}, ${dayName}</div>
          <div class="list-item__title">
            
            ${displayTitle}
          </div>
          <div class="list-item__reason">${displayReason}</div>
        </div>
      `;
      listContainer.insertAdjacentHTML("beforeend", itemHtml);
    });
  };

  window.updateLeaveBalanceUI = function () {
    const balance = JSON.parse(localStorage.getItem("leaveBalance"));
    const leaves = JSON.parse(localStorage.getItem("myLeaves")) || [];

    const typeMap = {
      "Compensatory Off": "comp",
      "My Day": "myday",
      "Personal Time Off": "pto",
    };

    const determineDuration = (item) => {
      if (item.isHalfDay) return 0.5;
      if (item.duration) return item.duration;
      if (item.start && item.end) {
        const s = new Date(item.start);
        const e = new Date(item.end);
        s.setHours(0, 0, 0, 0);
        e.setHours(0, 0, 0, 0);
        return Math.ceil((e.getTime() - s.getTime()) / (1000 * 3600 * 24)) + 1;
      }
      return 1;
    };

    Object.keys(balance).forEach((type) => {
      const cls = typeMap[type];
      if (cls) {
        const availEl = document.querySelector(`.stats-available--${cls}`);
        const bookedEl = document.querySelector(`.stats-booked--${cls}`);
        availEl.textContent = balance[type];

        const bookedCount = leaves
          .filter((l) => l.title === type)
          .reduce((sum, current) => sum + determineDuration(current), 0);
        bookedEl.textContent = bookedCount;
      }
    });

    const totalBooked = leaves.reduce(
      (sum, current) => sum + determineDuration(current),
      0,
    );
    const bookedSummary = document.querySelector(".tabs__stat-value--booked");
    bookedSummary.textContent = totalBooked;
  };

  const upcomingFilter = document.querySelector(".filter-select--upcoming");
  const pastFilter = document.querySelector(".filter-select--past");

  upcomingFilter.addEventListener("change", (e) => {
    renderEvents(".holidays-list--upcoming", e.target.value, true);
  });

  pastFilter.addEventListener("change", (e) => {
    renderEvents(".holidays-list--past", e.target.value, false);
  });

  const leaveModal = document.querySelector(".leave-modal-overlay");
  const applyLeaveBtn = document.querySelector(".apply-leave-btn");
  const closeModalBtn = document.querySelector(".modal__close");
  const cancelModalBtn = document.querySelector(".cancel-leave-btn");

  applyLeaveBtn.addEventListener("click", () => {
    leaveModal.classList.add("active");
  });

  window.hideLeaveModal = () => {
    leaveModal.classList.remove("active");
  };

  closeModalBtn.addEventListener("click", window.hideLeaveModal);
  cancelModalBtn.addEventListener("click", window.hideLeaveModal);

  const loadInitialData = () => {
    const storedLeaves = JSON.parse(localStorage.getItem("myLeaves")) || [];
    window.eventsData = [...HOLIDAYS_DATA, ...storedLeaves];

    window.renderEvents(".holidays-list--upcoming", "all", true);
    window.renderEvents(".holidays-list--past", "all", false);
    window.updateLeaveBalanceUI();
  };

  loadInitialData();
});

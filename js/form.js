const FORM_ID = "1FAIpQLSeL1ChC1QA0HqfpfogWgA8Yg9wHNBqk5OAXUOnHOXtZtSnjcQ";
const GOOGLE_FORM_ACTION = `https://docs.google.com/forms/d/e/${FORM_ID}/formResponse`;

document.addEventListener("DOMContentLoaded", function () {
  const leaveForm = document.querySelector(".leave-form");

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const minDate = new Date();
  minDate.setMonth(today.getMonth() - 2);
  minDate.setHours(0, 0, 0, 0);

  const maxDate = new Date();

  maxDate.setMonth(today.getMonth() + 5);
  maxDate.setHours(0, 0, 0, 0);

  // Helper to format date for input 'min' and 'max' attributes (YYYY-MM-DD)
  const formatDateForInput = (date) => {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, "0");
    console.log(m);
    const d = String(date.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  };

  const minDateStr = formatDateForInput(minDate);
  const maxDateStr = formatDateForInput(maxDate);

  const startInput = document.querySelector(".start-date-input");
  const endInput = document.querySelector(".end-date-input");

  if (startInput) {
    startInput.setAttribute("min", minDateStr);
    startInput.setAttribute("max", maxDateStr);

    startInput.addEventListener("change", function () {
      if (this.value) {
        endInput.setAttribute("min", this.value);
      } else {
        endInput.setAttribute("min", minDateStr);
      }
    });
  }
  if (endInput) {
    endInput.setAttribute("min", minDateStr);
    endInput.setAttribute("max", maxDateStr);

    endInput.addEventListener("change", function () {
      if (this.value) {
        startInput.setAttribute("max", this.value);
      } else {
        startInput.setAttribute("max", maxDateStr);
      }
    });
  }

  leaveForm.addEventListener("reset", function () {
    if (startInput) {
      startInput.setAttribute("min", minDateStr);
      startInput.setAttribute("max", maxDateStr);
    }
    if (endInput) {
      endInput.setAttribute("min", minDateStr);
      endInput.setAttribute("max", maxDateStr);
    }
  });

  // Ensure form resets when modal is closed via buttons
  const closeBtns = document.querySelectorAll(
    ".modal__close, .cancel-leave-btn",
  );
  closeBtns.forEach((btn) => {
    btn.addEventListener("click", () => leaveForm.reset());
  });

  leaveForm.addEventListener("submit", async function (e) {
    e.preventDefault();

    const leaveType = document.querySelector(".leave-type-select").value;
    const startInput = document.querySelector(".start-date-input").value;
    const endInput = document.querySelector(".end-date-input").value;
    const reason = document.querySelector(".leave-reason-textarea").value;
    const isHalfDay = document.querySelector(".half-day-checkbox").checked;

    const startDate = new Date(startInput);
    const endDate = new Date(endInput);

    startDate.setHours(0, 0, 0, 0);
    endDate.setHours(0, 0, 0, 0);

    const handleError = (message) => {
      alert(message);
      leaveForm.reset();
      if (window.hideLeaveModal) {
        window.hideLeaveModal();
      }
    };

    if (endDate < startDate) {
      handleError("End date cannot be before start date!");
      return;
    }

    if (isHalfDay && startInput !== endInput) {
      handleError("Half day can only be applied for a single date!");
      return;
    }

    if (
      startDate < minDate ||
      startDate > maxDate ||
      endDate < minDate ||
      endDate > maxDate
    ) {
      handleError(
        `Please select dates between ${minDateStr} and ${maxDateStr}.`,
      );
      return;
    }

    const getLocalDateString = (date) => {
      const y = date.getFullYear();
      const m = String(date.getMonth() + 1).padStart(2, "0");
      const d = String(date.getDate()).padStart(2, "0");
      return `${y}-${m}-${d}`;
    };

    if (leaveType === "My Day") {
      let tempDate = new Date(startDate);
      const invalidMyDayDates = [];
      while (tempDate <= endDate) {
        const dateStr = getLocalDateString(tempDate);
        if (!MY_DAY_ALLOWED_DATES.includes(dateStr)) {
          invalidMyDayDates.push(dateStr);
        }
        tempDate.setDate(tempDate.getDate() + 1);
      }

      if (invalidMyDayDates.length > 0) {
        handleError(
          `'My Day' leave can ONLY be applied for the following dates:\n- ${MY_DAY_ALLOWED_DATES}`,
        );
        return;
      }
    }

    const storedLeaves = JSON.parse(localStorage.getItem("myLeaves")) || [];
    let dayDiff = 0;
    let currentDate = new Date(startDate);

    while (currentDate <= endDate) {
      const dayOfWeek = currentDate.getDay();
      const dateString = getLocalDateString(currentDate);

      const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
      const holiday = HOLIDAYS_DATA.find((h) => h.start === dateString);

      const existingLeave = storedLeaves.find((leave) => {
        const lStart = new Date(leave.start);
        const lEnd = new Date(leave.end);
        lStart.setHours(0, 0, 0, 0);
        lEnd.setHours(0, 0, 0, 0);
        return currentDate >= lStart && currentDate <= lEnd;
      });

      if (!isWeekend && !holiday && !existingLeave) {
        // It's a valid working day
        dayDiff += isHalfDay ? 0.5 : 1;
      }

      currentDate.setDate(currentDate.getDate() + 1);
    }

    if (dayDiff === 0) {
      handleError("No leave days to apply!");
      return;
    }

    let balance = JSON.parse(localStorage.getItem("leaveBalance"));

    if (balance[leaveType] < dayDiff) {
      handleError(
        `Insufficient balance! You requested ${dayDiff} days but only ${balance[leaveType]} are available.`,
      );
      return;
    } else {
      balance[leaveType] -= dayDiff;
      localStorage.setItem("leaveBalance", JSON.stringify(balance));
    }

    const newLeave = {
      title: leaveType,
      start: startInput,
      end: endInput,
      type: "leave",
      reason: reason,
      isHalfDay: isHalfDay,
      duration: dayDiff,
    };

    storedLeaves.push(newLeave);
    localStorage.setItem("myLeaves", JSON.stringify(storedLeaves));

    window.eventsData.push(newLeave);
    window.renderEvents(".holidays-list--upcoming", "all", true);
    window.renderEvents(".holidays-list--past", "all", false);

    window.updateLeaveBalanceUI();
    const half = isHalfDay ? "Yes" : "No";

    const formDataEncoded = new URLSearchParams({
      "entry.316905609": leaveType,
      "entry.226859746_year": startDate.getFullYear(),
      "entry.226859746_month": startDate.getMonth() + 1,
      "entry.226859746_day": startDate.getDate(),
      "entry.1200450510_year": endDate.getFullYear(),
      "entry.1200450510_month": endDate.getMonth() + 1,
      "entry.1200450510_day": endDate.getDate(),
      "entry.2144845468": reason,
      "entry.1049921157": half,
    });

    try {
      fetch(GOOGLE_FORM_ACTION, {
        method: "POST",
        mode: "no-cors",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: formDataEncoded.toString(),
      });
      console.log("Leave info sent to spreadsheet");
    } catch (error) {
      console.log("Submission error", error);
    }

    leaveForm.reset();
    window.hideLeaveModal();
  });
});

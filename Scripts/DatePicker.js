// Cipher Coff — themed date dropdown for the "Add change" box
function createDatePicker(Toggle, Pop, Box) {
    // -1- DOM Elements

    const Input = Toggle.form.elements.date;

    // -2- State

    let selected = new Date();
    let focused = new Date(); // the day the keyboard is on, it also decides the month shown

    // -3- Functions

    // 3.1 - Pad
    // Returns a number as two digits.

    const pad = (value) => String(value).padStart(2, "0");

    // 3.2 - ISO Date
    // Formats a local date as YYYY-MM-DD.

    const iso = (date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

    // 3.3 - Is Arabic
    // Reports whether the page is in Arabic.

    const isArabic = () => document.documentElement.lang === "ar";

    // 3.4 - Format Date
    // Formats a date in the active locale.

    const format = (date, options) => date.toLocaleDateString(isArabic() ? "ar-EG-u-nu-latn" : "en-GB", options);

    // 3.5 - Add Days
    // Returns the date shifted by a number of days.

    const addDays = (date, days) => new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);

    // 3.6 - Add Months
    // Shifts by months and stays inside the target month.

    const addMonths = (date, months) => {
        const last = new Date(date.getFullYear(), date.getMonth() + months + 1, 0).getDate();
        return new Date(date.getFullYear(), date.getMonth() + months, Math.min(date.getDate(), last));
    };

    // 3.7 - Create Button
    // Returns a button with text, label and click handler.

    function button(className, text, label, onClick) {
        const el = document.createElement("button");
        el.type = "button";
        el.className = className;
        el.textContent = text;
        if (label) el.setAttribute("aria-label", label);
        el.addEventListener("click", onClick);
        return el;
    }

    // 3.8 - Render Calendar
    // Rebuilds the toggle text, hidden input and month grid.

    function render() {
        Toggle.textContent = format(selected, { day: "numeric", month: "long", year: "numeric" });
        Input.value = iso(selected);

        const head = document.createElement("div");
        head.className = "Date-Head";
        const title = document.createElement("b");
        title.setAttribute("aria-live", "polite");
        title.textContent = format(focused, { month: "long", year: "numeric" });
        const move = (months) => () => {
            focused = addMonths(focused, months);
            render();
            Pop.querySelector(`[data-month="${months}"]`).focus();
        };
        const previous = button("Date-Nav", "‹", isArabic() ? "الشهر السابق" : "Previous month", move(-1));
        const next = button("Date-Nav", "›", isArabic() ? "الشهر التالي" : "Next month", move(1));
        previous.dataset.month = -1;
        next.dataset.month = 1;
        head.append(previous, title, next);

        const grid = document.createElement("div");
        grid.className = "Date-Grid";
        const firstDay = isArabic() ? 6 : 1; // Saturday in Arabic, Monday in English
        const month = new Date(focused.getFullYear(), focused.getMonth(), 1);
        const start = addDays(month, -((month.getDay() - firstDay + 7) % 7));

        for (let i = 0; i < 7; i++) {
            const name = document.createElement("span");
            name.textContent = format(addDays(start, i), { weekday: isArabic() ? "narrow" : "short" });
            grid.append(name);
        }
        for (let i = 0; i < 42; i++) {
            const day = addDays(start, i);
            const cell = button("Date-Day", day.getDate(), format(day, { dateStyle: "full" }), () => {
                selected = focused = day;
                render();
                open(false);
                Toggle.focus();
            });
            cell.dataset.date = iso(day);
            cell.tabIndex = iso(day) === iso(focused) ? 0 : -1;
            cell.classList.toggle("Is-Outside", day.getMonth() !== focused.getMonth());
            cell.classList.toggle("Is-Today", iso(day) === iso(new Date()));
            cell.setAttribute("aria-pressed", iso(day) === iso(selected));
            grid.append(cell);
        }
        Pop.replaceChildren(head, grid);
    }

    // 3.9 - Focus Day
    // Moves keyboard focus to the current day.

    const focusDay = () => Pop.querySelector(`[data-date="${iso(focused)}"]`)?.focus();

    // 3.10 - Open Calendar
    // Shows or hides the dropdown.

    function open(state) {
        Pop.hidden = !state;
        Toggle.setAttribute("aria-expanded", state);
    }

    // -4- Event Listeners

    Toggle.addEventListener("click", () => {
        const state = Pop.hidden;
        focused = selected;
        render();
        open(state);
        if (state) {
            focusDay();
            Pop.scrollIntoView({ block: "nearest" });
        }
    });

    Pop.addEventListener("keydown", (event) => {
        if (event.key === "Escape") {
            event.preventDefault(); // closes the calendar only, not the whole box
            open(false);
            Toggle.focus();
            return;
        }
        if (!event.target.classList.contains("Date-Day")) return;
        const forward = isArabic() ? -1 : 1;
        const days = { ArrowLeft: -forward, ArrowRight: forward, ArrowUp: -7, ArrowDown: 7 }[event.key];
        const months = { PageUp: -1, PageDown: 1 }[event.key];
        if (!days && !months) return;
        event.preventDefault();
        focused = days ? addDays(focused, days) : addMonths(focused, months);
        render();
        focusDay();
    });

    Box.addEventListener("close", () => open(false));
    Box.addEventListener("pointerdown", (event) => {
        if (!event.target.closest(".Date-Field")) open(false);
    });

    // -5- Public Interface

    return {
        render,
        set(date) {
            selected = focused = date;
            open(false);
            render();
        }
    };
}

const DatePicker = createDatePicker(document.getElementById("Date-Toggle"), document.getElementById("Date-Pop"), document.getElementById("Note-Box"));

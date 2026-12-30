// Cipher Coff — Experience Entries from the Admin Panel
(() => {
    const Root = document.documentElement;
    const List = document.querySelector(".Timeline");
    const FIRST_BUILT_IN = "2023"; // year of the entry written in the HTML
    let items = [];

    const make = (tag, className, text = "") => Object.assign(document.createElement(tag), { className, textContent: text });

    function row(item) {
        const pick = (key) => (Root.lang === "ar" && item[`${key}Ar`]) || item[key] || "";
        const entry = make("li", "Row Is-Cloud");
        const when = make("div", "When");
        when.append(make("b", "", item.when || item.date.slice(0, 4)), make("span", "", pick("place")));
        const what = make("div", "What");
        const title = make("h3", "", pick("title"));
        if (item.org) title.append(" ", make("span", "", `· ${pick("org")}`));
        what.append(title, make("p", "", pick("desc")));
        entry.append(when, what);
        return entry;
    }

    // Newest first: recent roles go above the built-in entry, older ones below it
    function render() {
        List.querySelectorAll(".Is-Cloud").forEach((old) => old.remove());
        const recent = items.filter((item) => item.date >= FIRST_BUILT_IN);
        List.prepend(...recent.map(row));
        List.append(...items.filter((item) => !recent.includes(item)).map(row));
    }

    Store.watch("experience", (list) => {
        items = list;
        render();
    });
    new MutationObserver(render).observe(Root, { attributeFilter: ["lang"] });
})();

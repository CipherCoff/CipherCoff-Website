// Cipher Coff — Project Cards from the Admin Panel
(() => {
    // -1- Constants

    const Root = document.documentElement;
    const Grid = document.querySelector(".Work-Grid");
    const BUILT_IN = Grid.children.length;
    const CATEGORIES = {
        en: { websites: "Website", games: "Game", visuals: "Visual", others: "Other", open: "Open project" },
        ar: { websites: "موقع", games: "لعبة", visuals: "تصميم", others: "أخرى", open: "افتح المشروع" }
    };
    let items = [];

    // -2- Functions

    const make = (tag, className, text = "") => Object.assign(document.createElement(tag), { className, textContent: text });

    // 2.1 - Build Card
    // Uses textContent only, so stored text can never run as markup.

    function card(item, index) {
        const arabic = Root.lang === "ar";
        const words = CATEGORIES[arabic ? "ar" : "en"];
        const article = make("article", "Card Project Is-Cloud");
        article.dataset.category = item.category;
        article.style.cssText = "--card-a:var(--Secondary-Accent); --card-b:var(--Primary-Accent)";

        const cover = make("div", "Project-Cover");
        cover.setAttribute("aria-hidden", "true");
        cover.append(make("span", "Project-Index", String(index).padStart(2, "0")), make("span", "Project-Monogram", item.title));

        if (/^data:image\/(webp|jpeg);base64,/.test(item.image || "")) {
            cover.classList.add("Has-Image");
            cover.prepend(Object.assign(document.createElement("img"), { src: item.image, alt: "" }));
        }

        const meta = make("div", "Project-Meta");
        meta.append(make("span", "", words[item.category]), make("span", "", item.date.slice(0, 4)));
        const tags = make("ul", "Tags");
        tags.append(...(item.tags || "").split(",").map((tag) => tag.trim()).filter(Boolean).map((tag) => make("li", "", tag)));

        const link = make("a", "Project-Link", `${words.open} ↗`);
        link.href = item.link;
        if (/^https?:/i.test(item.link)) Object.assign(link, { target: "_blank", rel: "noopener" });

        const body = make("div", "Project-Body");
        body.append(meta, make("h3", "", (arabic && item.titleAr) || item.title), make("p", "", (arabic && item.descAr) || item.desc), tags, link);
        article.append(cover, body);
        return article;
    }

    // 2.2 - Render
    // Replaces the cloud cards, oldest first, after the built-in ones.

    function render() {
        Grid.querySelectorAll(".Is-Cloud").forEach((old) => old.remove());
        Grid.append(...[...items].reverse().map((item, i) => card(item, BUILT_IN + i + 1)));
        refreshProjects();
    }

    // -3- Source

    Store.watch("projects", (list) => {
        items = list;
        render();
    });
    new MutationObserver(render).observe(Root, { attributeFilter: ["lang"] });
})();

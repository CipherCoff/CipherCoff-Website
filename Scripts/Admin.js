// Cipher Coff — Admin Panel
const Admin = (() => {
    // -1- Elements

    const Root = document.documentElement;
    const Body = document.createElement("div");
    Body.className = "Admin";
    const field = (name, label, type = "text", extra = "") =>
        `<input name="${name}" type="${type}" placeholder="${label}" aria-label="${label}" ${extra}>`;
    const DATED = field("title", "Title", "text", 'maxlength="160" required') + "<!--date-->";
    const SECTIONS = {
        notifications: ["Notifications", DATED],
        news: ["Writing", DATED + field("link", "Link (optional)", "text", 'dir="ltr"') +
            `<textarea name="desc" placeholder="Description" aria-label="Description" maxlength="600" rows="3"></textarea>
             <textarea name="descAr" placeholder="الوصف" aria-label="Arabic description" maxlength="600" rows="3" dir="rtl"></textarea>`],
        experience: ["Experience", DATED.replace('placeholder="Title" aria-label="Title"', 'placeholder="Role" aria-label="Role"') +
            field("titleAr", "المسمى", "text", 'maxlength="160" dir="rtl"') +
            field("org", "Organisation", "text", 'maxlength="100"') + field("orgAr", "الجهة", "text", 'maxlength="100" dir="rtl"') +
            field("place", "Location", "text", 'maxlength="60"') + field("placeAr", "المكان", "text", 'maxlength="60" dir="rtl"') +
            field("when", "Period, e.g. 2024 – Present", "text", 'maxlength="40"') +
            `<textarea name="desc" placeholder="Description" aria-label="Description" maxlength="600" rows="3" required></textarea>
             <textarea name="descAr" placeholder="الوصف" aria-label="Arabic description" maxlength="600" rows="3" dir="rtl"></textarea>`],
        projects: ["Projects",
            field("title", "Name", "text", 'maxlength="60" required') +
            field("titleAr", "الاسم", "text", 'maxlength="60" dir="rtl"') +
            `<textarea name="desc" placeholder="Description" aria-label="Description" maxlength="500" rows="3" required></textarea>
             <textarea name="descAr" placeholder="الوصف" aria-label="Arabic description" maxlength="500" rows="3" dir="rtl"></textarea>
             <fieldset class="Admin-Pills"><legend>Category</legend>${["websites", "games", "visuals", "others"].map((value, i) =>
                `<label><input type="radio" name="category" value="${value}" ${i ? "" : "checked"}><span>${value}</span></label>`).join("")}</fieldset>` +
            field("tags", "Tags, comma separated", "text", 'maxlength="120"') +
            field("link", "https://… or Work/Projects/…", "text", 'dir="ltr" maxlength="500" required') +
            `<label class="Admin-Upload">Cover image (optional)<input type="file" accept="image/png, image/jpeg, image/webp"></label>
             <input type="hidden" name="image">
             <img class="Admin-Preview" alt="Cover preview" hidden>
             <button class="Button Ghost" type="button" data-unimage hidden>Remove image</button>`]
    };
    const NAMES = Object.keys(SECTIONS);
    Body.innerHTML = `
        <p class="Admin-Status" role="status"></p>
        <form data-login hidden>
            ${field("email", "Email", "email", 'autocomplete="username" required')}
            ${field("password", "Password", "password", 'autocomplete="current-password" required')}
            <button class="Button" type="submit">Sign in</button>
            <button class="Button Ghost" type="button" data-google>Continue with Google</button>
            <button class="Button Ghost" type="button" data-github>Continue with GitHub</button>
        </form>
        <div data-panel hidden>
            <div class="Admin-Tabs" role="tablist">${NAMES.map((name) =>
                `<button type="button" role="tab" id="Admin-Tab-${name}" data-tab="${name}" aria-controls="Admin-Form-${name}">${SECTIONS[name][0]}</button>`).join("")}</div>
            ${NAMES.map((name) => `
            <form id="Admin-Form-${name}" data-list="${name}" role="tabpanel" aria-labelledby="Admin-Tab-${name}">
                ${SECTIONS[name][1].replace("<!--date-->", `
                <div class="Date-Field">
                    <span id="Admin-Date-Label-${name}">Date</span>
                    <button type="button" class="Date-Toggle" aria-expanded="false" aria-describedby="Admin-Date-Label-${name}"></button>
                    <input type="hidden" name="date">
                    <div class="Date-Pop" role="group" aria-labelledby="Admin-Date-Label-${name}" hidden></div>
                </div>`)}
                <button class="Button" type="submit">Publish</button>
                <button class="Button Ghost" type="reset" hidden>Cancel edit</button>
                <ul></ul>
            </form>`).join("")}
            <button class="Button Ghost" type="button" data-link>Link GitHub to this account</button>
            <button class="Button Ghost" type="button" data-out>Sign out</button>
        </div>`;
    const Status = Body.querySelector(".Admin-Status");
    const Login = Body.querySelector("[data-login]");
    const Panel = Body.querySelector("[data-panel]");
    const Out = Body.querySelector("[data-out]");
    const Tabs = [...Body.querySelectorAll("[data-tab]")];
    const MESSAGES = {
        "auth/too-many-requests": "Too many attempts. Firebase paused this account or device for a while. Wait, then try once.",
        "auth/invalid-credential": "Wrong email or password.",
        "auth/popup-closed-by-user": "Google window closed before sign-in finished.",
        "auth/popup-blocked": "The browser blocked the Google window. Allow pop-ups for this site.",
        "auth/unauthorized-domain": `Add "${location.hostname}" in Firebase > Authentication > Settings > Authorized domains.`,
        "auth/operation-not-supported-in-this-environment": "Sign-in needs a web server. Do not open the HTML file directly.",
        "auth/network-request-failed": "No connection to Firebase.",
        "auth/account-exists-with-different-credential": "This email already uses another method. Sign in with it, then press Link GitHub.",
        "auth/provider-already-linked": "GitHub is already linked.",
        "auth/operation-not-allowed": "Enable this sign-in method in the Firebase console.",
        "permission-denied": "Firestore refused. Publish the latest firestore.rules."
    };
    let Win = null;
    const Pickers = new Map(); // date dropdown of each dated form
    Body.querySelectorAll(".Date-Field").forEach((box) => {
        const form = box.closest("form");
        const picker = createDatePicker(box.querySelector(".Date-Toggle"), box.querySelector(".Date-Pop"), Body);
        picker.set(new Date());
        Pickers.set(form, picker);
    });
    let asked = false; // true only after the person presses a sign-in button

    // -2- Functions

    const report = (error) => (Status.textContent = MESSAGES[error.code] || `Failed: ${error.code || error.message}`);

    // 2.1 - Unlock
    // Shows the editor to the owner, or the sign-in form to everyone else.

    function unlock(allowed) {
        Panel.hidden = !allowed;
        Login.hidden = allowed || !Store.cloud;
        Root.toggleAttribute("data-admin", allowed);
    }

    // 2.2 - Check User
    // Only the verified owner stays signed in. Firestore rules enforce the same on the server.

    async function check(user) {
        const owner = user?.email?.toLowerCase() === ADMIN_EMAIL;
        unlock(owner && user.emailVerified);
        if (!user) return;
        if (owner && user.emailVerified) {
            Status.textContent = `Signed in as ${user.email}`;
            return;
        }
        try {
            if (!owner) Status.textContent = "This account is not the site owner.";
            else if (asked) {
                await Store.verifyEmail(user);
                Status.textContent = "Verification email sent. Open its link, then sign in again.";
            } else Status.textContent = "Email not verified yet. Sign in to get a new link.";
        } finally {
            asked = false;
            await Store.signOut();
        }
    }

    // Select Tab
    // Shows one section and hides the others.

    function select(name) {
        Tabs.forEach((tab) => {
            const on = tab.dataset.tab === name;
            tab.setAttribute("aria-selected", on);
            tab.tabIndex = on ? 0 : -1;
            Body.querySelector(`[data-list="${tab.dataset.tab}"]`).hidden = !on;
        });
    }

    // Preview
    // Shows the chosen cover image and its remove button.

    function preview(form) {
        const image = form.querySelector(".Admin-Preview");
        if (!image) return;
        const data = form.elements.image.value;
        data ? (image.src = data) : image.removeAttribute("src");
        image.hidden = form.querySelector("[data-unimage]").hidden = !data;
    }

    // Shrink Image
    // Resizes and re-encodes, so the picture fits inside a Firestore document.

    async function shrink(file) {
        const bitmap = await createImageBitmap(file);
        const canvas = document.createElement("canvas");
        for (const width of [1200, 900, 640]) {
            canvas.width = Math.min(width, bitmap.width);
            canvas.height = Math.round(bitmap.height * (canvas.width / bitmap.width));
            const context = canvas.getContext("2d");
            context.fillStyle = "#fff"; // JPEG has no transparency
            context.fillRect(0, 0, canvas.width, canvas.height);
            context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
            let data = canvas.toDataURL("image/webp", 0.8);
            if (!data.startsWith("data:image/webp")) data = canvas.toDataURL("image/jpeg", 0.8);
            if (data.length <= 200000) return data;
        }
        throw new Error("Image is too detailed. Choose a simpler or smaller one.");
    }

    // 2.3 - Render List
    // Draws one collection with its delete buttons.

    function render(name, items) {
        const form = Body.querySelector(`[data-list="${name}"]`);
        const action = (text, run) => Object.assign(document.createElement("button"), { type: "button", textContent: text, onclick: run });
        form.querySelector("ul").replaceChildren(...items.map((item) => {
            const row = document.createElement("li");
            const label = document.createElement("span");
            label.textContent = `${item.date} · ${item.title}`;
            label.dir = "auto";
            row.append(label);
            if (name === "projects" || name === "experience") row.append(action("Edit", () => {
                form.reset();
                Object.entries(item).forEach(([key, value]) => { if (form.elements[key]) form.elements[key].value = value; });
                form.dataset.id = item.id;
                form.dataset.date = item.date;
                preview(form);
                if (form.querySelector(".Date-Field")) Pickers.get(form).set(new Date(`${item.date}T00:00:00`));
                form.querySelector("[type=submit]").textContent = "Save changes";
                form.querySelector("[type=reset]").hidden = false;
                form.elements.title.focus();
            }));
            row.append(action("Delete", async () => {
                if (await confirmSheet(`Delete "${item.title}"?`)) Store.remove(name, item.id).catch(report);
            }));
            return row;
        }));
    }

    // 2.4 - Open Panel
    // Builds the window on first use, then shows it.

    function open() {
        if (!Win) {
            const title = document.createElement("span");
            title.textContent = "Admin";
            Win = Desktop.panel("admin", title, Body);
            NAMES.forEach((name) => Store.watch(name, (items) => render(name, items)));
            if (!Store.cloud) Status.textContent = "Firebase is not configured.";
        }
        Desktop.show(Win);
    }

    // -3- Event Listeners

    Body.addEventListener("submit", async (event) => {
        event.preventDefault();
        const form = event.target;
        const button = form.querySelector("[type=submit]");
        const data = Object.fromEntries(new FormData(form));
        Status.textContent = "";
        button.disabled = true;
        try {
            if (form === Login) {
                asked = true;
                await Store.signIn(data.email, data.password);
            } else {
                const name = form.dataset.list;
                if (name === "projects") {
                    data.date = form.dataset.date || new Date().toISOString().slice(0, 10);
                    if (/^\s*(?!https?:)[a-z][a-z0-9+.-]*:/i.test(data.link)) throw new Error("Use an https link or a relative path.");
                }
                if (form.dataset.id) await Store.update(name, form.dataset.id, data);
                else await Store.add(name, data);
                Status.textContent = "Saved.";
            }
            form.reset();
        } catch (error) {
            report(error);
        } finally {
            button.disabled = false;
        }
    });
    Body.addEventListener("reset", ({ target }) => {
        delete target.dataset.id;
        delete target.dataset.date;
        Pickers.get(target)?.set(new Date());
        if (target.elements.image) {
            target.elements.image.value = "";
            preview(target);
        }
        const cancel = target.querySelector("[type=reset]");
        if (!cancel) return;
        cancel.hidden = true;
        target.querySelector("[type=submit]").textContent = "Publish";
    });
    Body.addEventListener("change", async ({ target }) => {
        if (target.type !== "file" || !target.files[0]) return;
        const form = target.form;
        const button = form.querySelector("[type=submit]");
        button.disabled = true;
        Status.textContent = "Preparing image…";
        try {
            form.elements.image.value = await shrink(target.files[0]);
            preview(form);
            Status.textContent = "Image ready. Publish to save it.";
        } catch (error) {
            report(error);
        } finally {
            target.value = "";
            button.disabled = false;
        }
    });
    Body.querySelector("[data-unimage]").addEventListener("click", (event) => {
        const form = event.target.form;
        form.elements.image.value = "";
        preview(form);
    });
    Tabs.forEach((tab, i) => {
        tab.addEventListener("click", () => {
            Status.textContent = "";
            select(tab.dataset.tab);
        });
        tab.addEventListener("keydown", (event) => {
            const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
            if (!step) return;
            const next = Tabs[(i + step + Tabs.length) % Tabs.length];
            next.focus();
            next.click();
        });
    });
    select(NAMES[0]);
    Out.addEventListener("click", () => {
        Status.textContent = "";
        Store.signOut().catch(report);
    });
    [["[data-github]", () => Store.signInGitHub()], ["[data-link]", async () => {
        await Store.linkGitHub();
        Status.textContent = "GitHub linked.";
    }]].forEach(([selector, run]) => Body.querySelector(selector).addEventListener("click", () => {
        asked = true;
        Status.textContent = "Opening GitHub…";
        run().catch(report);
    }));
    Body.querySelector("[data-google]").addEventListener("click", () => {
        Status.textContent = "Opening Google…";
        asked = true;
        Store.signInGoogle().catch(report);
    });

    // -4- Session

    // Restores a saved sign-in on load, so the Writing buttons appear without opening the panel
    unlock(false);
    if (Store.cloud) Store.watchUser((user) => check(user).catch(report)).catch(report);

    return { open };
})();

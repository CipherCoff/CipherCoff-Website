// Cipher Coff — bottom sheet that replaces the browser confirm box
function confirmSheet(message) {
    const ar = document.documentElement.lang === "ar";
    const Sheet = document.createElement("dialog");
    Sheet.className = "Sheet";
    Sheet.innerHTML = `<p></p><form method="dialog"><button class="Button Ghost" value="" autofocus></button><button class="Button" value="yes"></button></form>`;
    const [Text, Form] = Sheet.children;
    Text.textContent = message;
    Text.dir = "auto";
    Form.children[0].textContent = ar ? "إلغاء" : "Cancel";
    Form.children[1].textContent = ar ? "حذف" : "Delete";
    Sheet.addEventListener("click", (event) => event.target === Sheet && Sheet.close());
    document.body.append(Sheet);
    Sheet.showModal();
    // Escape and the backdrop leave returnValue empty, which means cancel
    return new Promise((resolve) => Sheet.addEventListener("close", () => {
        resolve(Sheet.returnValue === "yes");
        Sheet.remove();
    }, { once: true }));
}

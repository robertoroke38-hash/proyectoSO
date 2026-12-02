/* BLOQUE 01 · DEPENDENCIAS
   Importa el cifrado y el análisis. Este archivo conecta sus resultados con la interfaz, sin implementar AES. */
import { encryptText, decryptText, cryptoAvailable, MAX_TEXT_BYTES, MAX_ENCRYPTED_CHARS } from "./crypto.js";
import { analyzeText } from "./text-analysis.js";

/* BLOQUE 02 · REFERENCIAS Y ESTADO DE LA PESTAÑA
   ui reúne los controles por su ID. Cada operación conserva un borrador en memoria; no se guarda información en almacenamiento persistente. */
const byId = id => document.getElementById(id);
const ui = {
    form: byId("crypto-form"),
    workspace: byId("herramienta"),
    source: byId("source-text"),
    password: byId("password"),
    file: byId("file-input"),
    fileInfo: byId("file-info"),
    upload: byId("upload-button"),
    clear: byId("clear-button"),
    process: byId("process-button"),
    processLabel: byId("process-label"),
    error: byId("error-message"),
    result: byId("result-text"),
    resultPanel: document.querySelector(".panel-resultado"),
    empty: byId("empty-state"),
    resultState: byId("result-state"),
    copy: byId("copy-button"),
    download: byId("download-button"),
    reuse: byId("reuse-button"),
    status: byId("status-text"),
    passwordToggle: byId("password-toggle"),
    motion: byId("motion-toggle"),
};
const modes = [...document.querySelectorAll('input[name="mode"]')];
const newDraft = () => ({ text: "", fileText: null, filename: "", result: null });
const state = { mode: "encrypt", busy: false, drafts: { encrypt: newDraft(), decrypt: newDraft() } };
const draft = () => state.drafts[state.mode];
const setIcon = (element, name) => element.querySelector("use").setAttribute("href", `#i-${name}`);
const setStatus = message => { ui.status.textContent = message; };

/* BLOQUE 03 · ANÁLISIS Y ACTUALIZACIÓN DE CONTEOS
   Reutiliza los conteos mientras el texto no cambie. En modo descifrar analiza el original recuperado, no los caracteres del paquete cifrado. */
const analysisFields = Object.fromEntries(["characters", "words", "letters", "numbers", "special"].map(name => [name, byId(`analysis-${name}`)]));
let analyzedText;
let analysis;
function updateAnalysis() {
    const text = state.mode === "encrypt" ? (draft().fileText ?? ui.source.value) : draft().result;
    if (text !== analyzedText) {
        analyzedText = text;
        analysis = text === null ? null : analyzeText(text);
    }
    for (const [name, element] of Object.entries(analysisFields)) {
        element.textContent = analysis ? analysis[name].toLocaleString("es-MX") : "—";
    }
    byId("analysis-context").textContent = state.mode === "encrypt" ? "Texto original" : analysis ? "Texto recuperado" : "Pendiente de descifrar";
    byId("analysis-note").textContent = analysis
        ? "Las palabras son grupos de letras o números. Los espacios y saltos cuentan como caracteres, no como especiales."
        : "El análisis del texto original aparecerá después de descifrar el mensaje.";
    return analysis;
}

/* BLOQUE 04 · VALIDACIÓN Y ESTADOS COMPARTIDOS
   Centraliza avisos, datos del archivo, resultado y bloqueo de controles para evitar estados contradictorios. */
/** Retira el aviso y las marcas de entrada inválida antes de una nueva interacción. */
function clearError() {
    ui.error.hidden = true;
    ui.source.removeAttribute("aria-invalid");
    ui.password.removeAttribute("aria-invalid");
}

/** Publica el error y, si corresponde, lleva el foco al campo que necesita corrección. */
function showError(message, field) {
    ui.error.textContent = message;
    ui.error.hidden = false;
    if (field) {
        field.setAttribute("aria-invalid", "true");
        field.focus();
    }
    setStatus("Revisa el aviso para continuar.");
}

/** Sincroniza los conteos, el nombre del archivo y la disponibilidad de la acción Limpiar. */
function updateInputInfo() {
    const counts = updateAnalysis();
    const count = state.mode === "encrypt" ? counts.characters : [...(draft().fileText ?? ui.source.value)].length;
    byId("character-count").textContent = `${count.toLocaleString("es-MX")} ${count === 1 ? "carácter" : "caracteres"}`;
    ui.clear.disabled = state.busy || !ui.source.value;
    ui.fileInfo.hidden = !draft().filename;
    ui.fileInfo.textContent = draft().filename ? `Archivo cargado: ${draft().filename}` : "";
}

/** Alterna ayuda y resultado; actualiza la clase visual y habilita solamente las acciones que tienen contenido. */
function renderResult() {
    const result = draft().result;
    ui.result.value = result ?? "";
    ui.result.hidden = result === null;
    ui.empty.hidden = result !== null;
    ui.resultPanel.classList.toggle("con-resultado", result !== null);
    ui.copy.disabled = ui.download.disabled = state.busy || result === null;
    ui.reuse.hidden = result === null || state.mode !== "encrypt";
    ui.reuse.disabled = state.busy;
    ui.resultState.textContent = state.busy ? "Procesando…" : result !== null ? (state.mode === "encrypt" ? "Mensaje cifrado" : "Texto recuperado") : "Esperando texto";
    updateAnalysis();
}

/** Descarta resultados obsoletos cuando cambia la entrada, evitando exportar un mensaje anterior por accidente. */
function invalidateResult() {
    draft().result = null;
    renderResult();
    clearError();
}

/** Bloquea entradas durante una operación asíncrona y comunica el estado de procesamiento. */
function setBusy(busy, label) {
    state.busy = busy;
    ui.form.setAttribute("aria-busy", String(busy));
    for (const control of [ui.source, ui.password, ui.upload, ui.file, ui.passwordToggle, ...modes]) control.disabled = busy;
    ui.process.disabled = busy || !cryptoAvailable;
    ui.processLabel.textContent = busy ? label : state.mode === "encrypt" ? "Cifrar mensaje" : "Descifrar mensaje";
    updateInputInfo();
    renderResult();
}

/* BLOQUE 05 · CAMBIO ENTRE CIFRAR Y DESCIFRAR
   Conserva el borrador saliente, restaura el de destino y actualiza etiquetas, requisitos y acciones sin abrir otra página. */
function changeMode(mode) {
    if (state.busy) return;
    draft().text = ui.source.value;
    state.mode = mode;
    const encrypting = mode === "encrypt";
    modes.forEach(input => { input.checked = input.value === mode; });
    ui.workspace.dataset.mode = mode;
    ui.source.value = draft().text;
    ui.file.value = "";
    ui.password.minLength = encrypting ? 12 : 1;
    ui.password.placeholder = encrypting ? "Crea una contraseña" : "Introduce la contraseña original";
    byId("source-label").textContent = encrypting ? "Tu mensaje" : "Mensaje cifrado";
    ui.source.placeholder = encrypting ? "Escribe aquí lo que quieres proteger…" : "Pega el mensaje cifrado completo o carga su archivo .txt…";
    byId("password-rule").textContent = encrypting ? "Mínimo 12 caracteres" : "La misma que utilizaste al cifrar";
    byId("password-hint").textContent = encrypting ? "Guárdala: la necesitarás para recuperar tu mensaje." : "Respeta las mayúsculas, los símbolos y los espacios de tu contraseña.";
    byId("input-hint").textContent = encrypting ? "También puedes arrastrar un archivo .txt aquí · UTF-8 · hasta 1 MiB." : "Carga el .txt cifrado con esta herramienta o pega el resultado completo.";
    byId("empty-description").textContent = encrypting ? "Tu mensaje cifrado aparecerá aquí. Solo la contraseña permitirá recuperarlo." : "Carga el mensaje cifrado e introduce su contraseña para recuperar el texto original.";
    setIcon(ui.process, encrypting ? "lock" : "unlock");
    clearError();
    setBusy(false);
    setStatus(encrypting ? "Listo para cifrar. Elige un texto y una contraseña." : "Listo para descifrar. Usa el mensaje completo y su contraseña.");
}

/* BLOQUE 06 · ENTRADA MANUAL Y LECTURA DE ARCHIVOS
   Los cambios invalidan resultados anteriores. Los .txt se validan por extensión, tamaño y UTF-8; se conserva el original, incluidos BOM y saltos CRLF. */
ui.source.addEventListener("input", () => {
    draft().text = ui.source.value;
    draft().fileText = null;
    draft().filename = "";
    invalidateResult();
    updateInputInfo();
    setStatus("Texto actualizado. Puedes procesar el mensaje.");
});
ui.password.addEventListener("input", () => {
    for (const saved of Object.values(state.drafts)) saved.result = null;
    renderResult();
    clearError();
    setStatus("Contraseña actualizada. Puedes procesar el mensaje.");
});
ui.upload.addEventListener("click", () => { ui.file.value = ""; ui.file.click(); });
ui.file.addEventListener("change", () => { if (ui.file.files[0]) loadFile(ui.file.files[0]); });

/** Lee un archivo validado sin subirlo a un servidor y devuelve el foco a un control útil al terminar. */
async function loadFile(file) {
    if (state.busy) return;
    clearError();
    if (!/\.txt$/i.test(file.name)) return showError("Selecciona un archivo con extensión .txt.");
    const limit = state.mode === "encrypt" ? MAX_TEXT_BYTES : MAX_ENCRYPTED_CHARS * 2;
    if (file.size > limit) return showError(state.mode === "encrypt" ? "El archivo supera 1 MiB. Carga un archivo más pequeño." : "El archivo cifrado supera el tamaño permitido.");
    setBusy(true, "Leyendo archivo…");
    try {
        const text = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(await file.arrayBuffer());
        draft().text = text;
        draft().fileText = text;
        draft().filename = file.name;
        draft().result = null;
        ui.source.value = text;
        setStatus(`Archivo ${file.name} cargado. Introduce la contraseña para continuar.`);
    } catch {
        showError("No se pudo leer el archivo. Comprueba que esté guardado como texto UTF-8.");
    } finally {
        ui.file.value = "";
        setBusy(false);
        (ui.error.hidden ? ui.source : ui.error).focus({ preventScroll: true });
    }
}

/* BLOQUE 07 · ARRASTRE DE ARCHIVOS
   Marca el destino durante el arrastre, impide la navegación accidental y entrega un único archivo a la misma función de lectura. */
const dropArea = byId("drop-area");
let dragDepth = 0;
for (const eventName of ["dragenter", "dragover"]) {
    dropArea.addEventListener(eventName, event => {
        if (!event.dataTransfer.types.includes("Files")) return;
        event.preventDefault();
        if (state.busy) return;
        if (eventName === "dragenter") dragDepth++;
        dropArea.classList.add("arrastrando");
    });
}
dropArea.addEventListener("dragleave", () => {
    if (--dragDepth <= 0) {
        dragDepth = 0;
        dropArea.classList.remove("arrastrando");
    }
});
dropArea.addEventListener("drop", event => {
    if (!event.dataTransfer.files.length) return;
    event.preventDefault();
    dragDepth = 0;
    dropArea.classList.remove("arrastrando");
    if (state.busy) return;
    if (event.dataTransfer.files.length !== 1) return showError("Carga un solo archivo .txt a la vez.");
    loadFile(event.dataTransfer.files[0]);
});

/* BLOQUE 08 · ACCIONES AUXILIARES DEL FORMULARIO
   Limpia el texto, muestra u oculta la contraseña y conecta los radios de operación. */
ui.clear.addEventListener("click", () => {
    ui.source.value = "";
    ui.source.dispatchEvent(new Event("input"));
    ui.source.focus();
    setStatus("Texto eliminado. Puedes empezar con otro mensaje.");
});
ui.passwordToggle.addEventListener("click", () => {
    const visible = ui.password.type === "password";
    ui.password.type = visible ? "text" : "password";
    ui.passwordToggle.setAttribute("aria-label", visible ? "Ocultar contraseña" : "Mostrar contraseña");
    ui.passwordToggle.setAttribute("aria-pressed", String(visible));
    setIcon(ui.passwordToggle, visible ? "eye-off" : "eye");
});
modes.forEach(input => input.addEventListener("change", () => changeMode(input.value)));

/* BLOQUE 09 · EJECUCIÓN DEL CIFRADO O DESCIFRADO
   Valida el texto y la contraseña, espera a Web Crypto y presenta el resultado o el error. El contenido del usuario se asigna como texto, nunca como HTML. */
ui.form.addEventListener("submit", async event => {
    event.preventDefault();
    if (state.busy || !cryptoAvailable) return;
    clearError();
    const text = draft().fileText ?? ui.source.value;
    if (!text.length) return showError("Escribe un mensaje o carga un archivo .txt con contenido.", ui.source);
    const password = ui.password.value;
    if (!password.length || (state.mode === "encrypt" && [...password].length < 12)) {
        return showError(state.mode === "encrypt" ? "Elige una contraseña de al menos 12 caracteres." : "Introduce la contraseña original del mensaje.", ui.password);
    }
    draft().result = null;
    setBusy(true, state.mode === "encrypt" ? "Cifrando mensaje…" : "Descifrando mensaje…");
    setStatus("Procesando en tu navegador. No cierres esta pestaña.");
    try {
        draft().result = await (state.mode === "encrypt" ? encryptText(text, password) : decryptText(text, password));
        setStatus(state.mode === "encrypt" ? "Mensaje cifrado. Ya puedes copiarlo, descargarlo o comprobar el descifrado." : "Mensaje recuperado. Ya puedes leerlo, copiarlo o descargarlo.");
    } catch (error) {
        showError(error.message || "No se pudo completar la operación. Revisa el mensaje y vuelve a intentar.");
    } finally {
        setBusy(false);
        if (draft().result !== null) {
            ui.result.focus({ preventScroll: true });
            if (matchMedia("(max-width: 760px)").matches) {
                ui.resultPanel.scrollIntoView({ behavior: motionPaused ? "instant" : "smooth", block: "start" });
            }
        } else if (!ui.error.hidden) {
            ui.error.focus({ preventScroll: true });
        }
    }
});

/* BLOQUE 10 · COPIA, DESCARGA Y REUTILIZACIÓN
   Exporta el resultado completo como texto o .txt. También permite probar el descifrado con el mensaje recién generado. */
ui.copy.addEventListener("click", async () => {
    if (draft().result === null) return;
    try {
        await navigator.clipboard.writeText(draft().result);
        setStatus("Resultado copiado al portapapeles.");
    } catch {
        ui.result.focus();
        ui.result.select();
        setStatus("El navegador bloqueó el portapapeles. El texto está seleccionado: cópialo con Ctrl+C o Cmd+C.");
    }
});
ui.download.addEventListener("click", () => {
    if (draft().result === null) return;
    const url = URL.createObjectURL(new Blob([draft().result], { type: "text/plain;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = state.mode === "encrypt" ? "mensaje-cifrado.txt" : "mensaje-recuperado.txt";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    setStatus("Descarga del archivo .txt iniciada.");
});
ui.reuse.addEventListener("click", () => {
    const encrypted = draft().result;
    if (encrypted === null || state.busy) return;
    changeMode("decrypt");
    ui.source.value = encrypted;
    ui.source.dispatchEvent(new Event("input"));
    setStatus("Mensaje listo para comprobar el descifrado. Se conserva la contraseña que acabas de utilizar.");
    ui.process.focus();
});

/* BLOQUE 11 · MOVIMIENTO Y REFLEJOS AMBIENTALES
   Coordina la preferencia del sistema, la pausa manual, los reflejos CSS y el render. La decoración permanece separada del cifrado. */
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
let motionPaused = reducedMotion.matches;
let sceneController;

/* El reflejo actualiza sus variables CSS una sola vez por cuadro solicitado.
   No modifica posiciones del formulario y se retira al pausar o al ocultar la pestaña. */
let lightFrame = 0;
let lightPointer = { x: 0, y: 0 };
/** Cancela la actualización pendiente y devuelve las variables de luz a su valor inicial. */
function resetAmbientLight() {
    cancelAnimationFrame(lightFrame);
    lightFrame = 0;
    document.body.style.removeProperty("--luz-x");
    document.body.style.removeProperty("--luz-y");
    ui.workspace.style.removeProperty("--reflejo-x");
    ui.workspace.style.removeProperty("--reflejo-y");
}
window.addEventListener("pointermove", event => {
    if (motionPaused || document.hidden || event.pointerType === "touch") return;
    lightPointer = { x: event.clientX, y: event.clientY };
    if (lightFrame) return;
    lightFrame = requestAnimationFrame(() => {
        lightFrame = 0;
        if (motionPaused || document.hidden) return;
        document.body.style.setProperty("--luz-x", `${lightPointer.x / innerWidth * 100}%`);
        document.body.style.setProperty("--luz-y", `${lightPointer.y / innerHeight * 100}%`);
        const bounds = ui.workspace.getBoundingClientRect();
        ui.workspace.style.setProperty("--reflejo-x", `${lightPointer.x - bounds.left}px`);
        ui.workspace.style.setProperty("--reflejo-y", `${lightPointer.y - bounds.top}px`);
    });
}, { passive: true });
window.addEventListener("pointerout", event => { if (!event.relatedTarget) resetAmbientLight(); });
document.addEventListener("visibilitychange", () => { if (document.hidden) resetAmbientLight(); });

/** Mantiene sincronizados el estado accesible del botón, las animaciones CSS y la pausa de Three.js. */
function updateMotion() {
    document.documentElement.dataset.motion = motionPaused ? "paused" : "active";
    ui.motion.setAttribute("aria-pressed", String(motionPaused));
    ui.motion.setAttribute("aria-label", motionPaused ? "Activar movimiento" : "Pausar movimiento");
    byId("motion-state").textContent = motionPaused ? "pausado" : "activo";
    byId("scene-caption").textContent = motionPaused ? "Movimiento en pausa." : "Mueve el cursor. Explora el núcleo.";
    setIcon(ui.motion, motionPaused ? "play" : "pause");
    if (motionPaused) resetAmbientLight();
    sceneController?.setPaused(motionPaused);
}
ui.motion.addEventListener("click", () => { motionPaused = !motionPaused; updateMotion(); });
reducedMotion.addEventListener("change", event => { motionPaused = event.matches; updateMotion(); });
document.querySelector('a[href="#como-funciona"]').addEventListener("click", () => { byId("como-funciona").open = true; });

/* BLOQUE 12 · INICIALIZACIÓN Y CARGA DEL RENDER
   Prepara el formulario y comprueba el contexto seguro. La importación del render tiene su propia recuperación de errores para permitir usar AES sin WebGL. */
changeMode("encrypt");
updateMotion();
if (!cryptoAvailable) showError("Para utilizar AES, abre index.html con Live Server en localhost o accede mediante HTTPS.");

import("./scene.js").then(({ createSecurityScene }) => {
    sceneController = createSecurityScene(byId("scene-shell"), byId("security-scene"), motionPaused);
}).catch(() => {
    byId("security-scene").hidden = true;
    byId("scene-caption").textContent = "Vista estática.";
});

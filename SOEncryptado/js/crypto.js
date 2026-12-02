/* BLOQUE 01 · FORMATO Y PARÁMETROS CRIPTOGRÁFICOS
   AES-256-GCM se ejecuta mediante Web Crypto. El resultado codifica en Base64: sal de 16 bytes, IV de 12 bytes y cifrado con etiqueta de 16 bytes.
   PBKDF2-SHA-256 usa 600 000 iteraciones. La sal y el IV son públicos; la contraseña nunca se exporta.
   La cadena context autentica estos parámetros: cambiarla impediría abrir mensajes existentes. */
const LEGACY_PREFIX = "SOE1."; // Solo para leer resultados de la versión anterior.
const SALT_BYTES = 16;
const IV_BYTES = 12;
const TAG_BITS = 128;
const ITERATIONS = 600_000;
const encoder = new TextEncoder();
const decoder = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true });
const context = encoder.encode("SOEncryptado/v1;AES-256-GCM;PBKDF2-SHA256;600000");

export const MAX_TEXT_BYTES = 1024 * 1024;
export const MAX_ENCRYPTED_CHARS = Math.ceil((MAX_TEXT_BYTES + SALT_BYTES + IV_BYTES + TAG_BITS / 8) / 3) * 4;
export const cryptoAvailable = Boolean(globalThis.isSecureContext && globalThis.crypto?.subtle);

/* BLOQUE 02 · CONVERSIÓN DE BYTES A BASE64
   Agrupa los bytes en porciones pequeñas para no desbordar la pila con archivos grandes. Base64 representa los datos; no realiza el cifrado. */
function toBase64(bytes) {
    const blocks = [];
    for (let offset = 0; offset < bytes.length; offset += 8192) {
        blocks.push(String.fromCharCode(...bytes.subarray(offset, offset + 8192)));
    }
    return btoa(blocks.join(""));
}

/* BLOQUE 03 · LECTURA Y VALIDACIÓN DEL PAQUETE
   Limita el tamaño, admite el antiguo prefijo y valida Base64. Después separa la sal, el IV y el contenido autenticado por sus posiciones fijas. */
function parseMessage(message) {
    if (message.length > MAX_ENCRYPTED_CHARS * 2 + LEGACY_PREFIX.length) {
        throw new Error("El mensaje cifrado supera el tamaño permitido.");
    }
    const compact = message.replace(/\s/g, "");
    const encoded = compact.startsWith(LEGACY_PREFIX) ? compact.slice(LEGACY_PREFIX.length) : compact;
    if (encoded.length > MAX_ENCRYPTED_CHARS || encoded.length % 4 !== 0 || !/^[A-Za-z0-9+/]+={0,2}$/.test(encoded)) {
        throw new Error("El mensaje cifrado está incompleto o tiene un formato inválido. Vuelve a cargarlo o copiarlo.");
    }
    const bytes = Uint8Array.from(atob(encoded), character => character.charCodeAt(0));
    if (bytes.length < SALT_BYTES + IV_BYTES + TAG_BITS / 8) {
        throw new Error("Faltan datos en el mensaje cifrado. Necesitas el resultado completo.");
    }
    return {
        salt: bytes.slice(0, SALT_BYTES),
        iv: bytes.slice(SALT_BYTES, SALT_BYTES + IV_BYTES),
        ciphertext: bytes.slice(SALT_BYTES + IV_BYTES),
    };
}

/* BLOQUE 04 · DERIVACIÓN DE LA CLAVE
   Convierte la contraseña en material de clave y aplica PBKDF2 con la sal del mensaje. La clave AES de 256 bits no es exportable y solo permite la operación solicitada. */
async function deriveKey(password, salt, usage) {
    if (!cryptoAvailable) {
        throw new Error("Abre la página con Live Server en localhost o usa HTTPS para habilitar el cifrado.");
    }
    const material = await crypto.subtle.importKey("raw", encoder.encode(password), "PBKDF2", false, ["deriveKey"]);
    return crypto.subtle.deriveKey(
        { name: "PBKDF2", salt, iterations: ITERATIONS, hash: "SHA-256" },
        material,
        { name: "AES-GCM", length: 256 },
        false,
        [usage],
    );
}

/* BLOQUE 05 · CIFRADO DEL TEXTO
   Valida la entrada, crea sal e IV aleatorios, deriva la clave y cifra con GCM. Empaqueta los parámetros públicos junto al cifrado y su etiqueta de autenticación. */
export async function encryptText(text, password) {
    if (!text.length) throw new Error("Escribe un mensaje o carga un archivo .txt con contenido.");
    if ([...password].length < 12) throw new Error("Elige una contraseña de al menos 12 caracteres.");
    const plaintext = encoder.encode(text);
    if (plaintext.byteLength > MAX_TEXT_BYTES) throw new Error("El texto supera 1 MiB. Usa un mensaje o archivo más pequeño.");
    if (!cryptoAvailable) throw new Error("Abre la página con Live Server en localhost o usa HTTPS para habilitar el cifrado.");

    const salt = crypto.getRandomValues(new Uint8Array(SALT_BYTES));
    const iv = crypto.getRandomValues(new Uint8Array(IV_BYTES));
    const key = await deriveKey(password, salt, "encrypt");
    const ciphertext = new Uint8Array(await crypto.subtle.encrypt(
        { name: "AES-GCM", iv, additionalData: context, tagLength: TAG_BITS }, key, plaintext,
    ));
    const packet = new Uint8Array(salt.length + iv.length + ciphertext.length);
    packet.set(salt);
    packet.set(iv, salt.length);
    packet.set(ciphertext, salt.length + iv.length);
    return toBase64(packet);
}

/* BLOQUE 06 · DESCIFRADO Y VERIFICACIÓN DE INTEGRIDAD
   Lee el paquete y vuelve a derivar la clave. GCM rechaza la operación si la contraseña o los datos no coinciden; solo después se interpreta el resultado como UTF-8. */
export async function decryptText(message, password) {
    if (!password.length) throw new Error("Introduce la contraseña con la que cifraste el mensaje.");
    const { salt, iv, ciphertext } = parseMessage(message);
    const key = await deriveKey(password, salt, "decrypt");
    let plaintext;
    try {
        plaintext = await crypto.subtle.decrypt(
            { name: "AES-GCM", iv, additionalData: context, tagLength: TAG_BITS }, key, ciphertext,
        );
    } catch {
        throw new Error("No se pudo descifrar. Comprueba la contraseña y que el mensaje esté completo y sin modificaciones.");
    }
    try {
        return decoder.decode(plaintext);
    } catch {
        throw new Error("El contenido recuperado no es texto UTF-8 válido.");
    }
}

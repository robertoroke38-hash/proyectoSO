/* BLOQUE 01 · REGLAS DEL ANÁLISIS
   Se analiza el texto original sin modificar el contenido que recibe AES.
   Caracteres: puntos de código Unicode, incluidos espacios y saltos de línea. Letras y números: sus categorías Unicode, incluidos acentos y ñ.
   Especiales: caracteres que no son letras, números ni espacios en blanco. Palabras: grupos de letras o números separados por signos o espacios. */
const letter = /\p{L}/u;
const number = /\p{N}/u;
const whitespace = /\s/u;
const word = /[\p{L}\p{N}][\p{L}\p{M}\p{N}]*/gu;

/* BLOQUE 02 · CÁLCULO Y DEVOLUCIÓN DE LOS CINCO CONTEOS
   Un recorrido clasifica cada carácter; otro cuenta los grupos de palabras. Devuelve un objeto de totales para que app.js actualice la interfaz. */
export function analyzeText(text) {
    const counts = { characters: 0, words: 0, letters: 0, numbers: 0, special: 0 };
    for (const character of text) {
        counts.characters++;
        if (letter.test(character)) counts.letters++;
        else if (number.test(character)) counts.numbers++;
        else if (!whitespace.test(character)) counts.special++;
    }
    for (const match of text.matchAll(word)) counts.words++;
    return counts;
}

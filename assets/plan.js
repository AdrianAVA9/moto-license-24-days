/* Plan de 24 días. "pags" son números de archivo dentro de paginas/capN/. */
window.PLAN = [
  { dia: 1,  tipo: "lectura", cap: 1, pags: [1, 18] },
  { dia: 2,  tipo: "lectura", cap: 1, pags: [19, 37] },
  { dia: 3,  tipo: "lectura", cap: 1, pags: [38, 56] },
  { dia: 4,  tipo: "lectura", cap: 1, pags: [57, 74] },
  { dia: 5,  tipo: "lectura", cap: 1, pags: [75, 92] },
  { dia: 6,  tipo: "lectura", cap: 2, pags: [1, 23] },
  { dia: 7,  tipo: "repaso",  titulo: "Repaso de los capítulos 1 y 2", fuentes: [1, 2, 3, 4, 5, 6] },
  { dia: 8,  tipo: "lectura", cap: 3, pags: [1, 16] },
  { dia: 9,  tipo: "lectura", cap: 3, pags: [17, 32] },
  { dia: 10, tipo: "lectura", cap: 3, pags: [33, 47] },
  { dia: 11, tipo: "lectura", cap: 4, pags: [1, 18] },
  { dia: 12, tipo: "lectura", cap: 4, pags: [19, 36] },
  { dia: 13, tipo: "lectura", cap: 4, pags: [37, 54] },
  { dia: 14, tipo: "lectura", cap: 4, pags: [55, 72] },
  { dia: 15, tipo: "repaso",  titulo: "Repaso de los capítulos 3 y 4", fuentes: [8, 9, 10, 11, 12, 13, 14] },
  { dia: 16, tipo: "lectura", cap: 5, pags: [1, 20] },
  { dia: 17, tipo: "lectura", cap: 5, pags: [21, 39] },
  { dia: 18, tipo: "lectura", cap: 5, pags: [40, 58] },
  { dia: 19, tipo: "lectura", cap: 6, pags: [1, 18] },
  { dia: 20, tipo: "repaso",  titulo: "Repaso de los capítulos 5 y 6", fuentes: [16, 17, 18, 19] },
  { dia: 21, tipo: "simulacro", titulo: "Simulacro 1" },
  { dia: 22, tipo: "simulacro", titulo: "Simulacro 2" },
  { dia: 23, tipo: "simulacro", titulo: "Simulacro 3" },
  { dia: 24, tipo: "simulacro", titulo: "Simulacro 4" }
];
window.CURSO = window.CURSO || { dias: {} };

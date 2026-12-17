let paginaActual = null;
let modeloActivoEl = null;
let rotY = 0;
let escalaActual = 0.4;

const audioEl = document.getElementById("ar-audio");
const cardTitle = document.getElementById("card-title");
const cardDesc = document.getElementById("card-desc");
const infoCard = document.getElementById("info-card");
const indexDrawer = document.getElementById("index-drawer");
const indexList = document.getElementById("index-list");
const colorPalette = document.getElementById("color-palette");
const hintText = document.getElementById("hint-text");

async function iniciarApp() {
  const params = new URLSearchParams(window.location.search);
  const res = await fetch("catalogo.json");
  const catalogo = await res.json();

  const libroId = params.get("libro") || Object.keys(catalogo)[0];
  const libro = catalogo[libroId] || catalogo[Object.keys(catalogo)[0]];
  const pagId = params.get("pag") || libro.paginas[0].id;

  construirIndice(libro, pagId);
  construirEscenaAR(libro);

  const pagInicial = libro.paginas.find(p => p.id === pagId) || libro.paginas[0];
  seleccionarPaginaUI(pagInicial);
  configurarControles();
  configurarGestosTactiles();
}

function construirEscenaAR(libro) {
  const targetsHTML = libro.paginas.map(p => `
    <a-entity id="target-${p.targetIndex}" mindar-image-target="targetIndex: ${p.targetIndex}">
      <a-gltf-model
        id="modelo-${p.id}"
        src="${p.modelo}"
        position="0 0 0"
        rotation="0 0 0"
        scale="${p.escalaInicial} ${p.escalaInicial} ${p.escalaInicial}"
      ></a-gltf-model>
    </a-entity>
  `).join("");

  document.getElementById("ar-container").innerHTML = `
    <a-scene
      mindar-image="imageTargetSrc: ${libro.targetsFile}; filterMinCF: 0.0001; filterBeta: 0.001;"
      color-space="sRGB"
      renderer="colorManagement: true, physicallyCorrectLights"
      vr-mode-ui="enabled: false"
      device-orientation-permission-ui="enabled: false"
    >
      <a-camera position="0 0 0" look-controls="enabled: false"></a-camera>
      ${targetsHTML}
    </a-scene>
  `;

  libro.paginas.forEach(p => {
    const targetEl = document.getElementById(`target-${p.targetIndex}`);
    targetEl.addEventListener("targetFound", () => {
      seleccionarPaginaUI(p);
      modeloActivoEl = document.getElementById(`modelo-${p.id}`);
      escalaActual = p.escalaInicial;
      hintText.classList.remove("hidden");
    });
    targetEl.addEventListener("targetLost", () => {
      hintText.classList.add("hidden");
    });
  });
}

function seleccionarPaginaUI(pagina) {
  paginaActual = pagina;
  cardTitle.textContent = pagina.titulo;
  cardDesc.textContent = pagina.descripcion;
  audioEl.pause();
  audioEl.src = pagina.audio;

  // Actualizar botones de colores
  colorPalette.innerHTML = "";
  pagina.colores.forEach(hex => {
    const btn = document.createElement("button");
    btn.className = "color-dot";
    btn.style.backgroundColor = hex;
    btn.addEventListener("click", () => cambiarColorModelo(hex));
    colorPalette.appendChild(btn);
  });

  // Marcar página activa en el índice
  document.querySelectorAll("#index-list button").forEach(b => {
    b.classList.toggle("active", b.dataset.pagId === pagina.id);
  });
}

function construirIndice(libro, pagInicialId) {
  indexList.innerHTML = "";
  libro.paginas.forEach(p => {
    const li = document.createElement("li");
    const btn = document.createElement("button");
    btn.textContent = p.etiqueta;
    btn.dataset.pagId = p.id;
    if (p.id === pagInicialId) btn.classList.add("active");
    btn.addEventListener("click", () => {
      seleccionarPaginaUI(p);
      indexDrawer.classList.add("hidden");
      infoCard.classList.remove("hidden");
    });
    li.appendChild(btn);
    indexList.appendChild(li);
  });
}

function cambiarColorModelo(hexColor) {
  if (!modeloActivoEl) return;
  const mesh = modeloActivoEl.getObject3D("mesh");
  if (!mesh) return;

  let encontroMalla = false;
  mesh.traverse(node => {
    if (node.isMesh && paginaActual.mallaEditable &&
        node.name.toLowerCase().includes(paginaActual.mallaEditable.toLowerCase())) {
      node.material.color.set(hexColor);
      encontroMalla = true;
    }
  });

  // Si el modelo aún no tiene el nombre exacto de la malla, cambia el color general para pruebas
  if (!encontroMalla) {
    mesh.traverse(node => {
      if (node.isMesh && node.material && node.material.color) {
        node.material.color.set(hexColor);
      }
    });
  }
}

function configurarControles() {
  document.getElementById("btn-menu").addEventListener("click", () => {
    indexDrawer.classList.toggle("hidden");
  });
  document.getElementById("btn-info").addEventListener("click", () => {
    infoCard.classList.toggle("hidden");
  });
  document.getElementById("btn-close-card").addEventListener("click", () => {
    infoCard.classList.add("hidden");
  });
  document.getElementById("btn-audio").addEventListener("click", () => {
    if (audioEl.paused) { audioEl.play(); } else { audioEl.pause(); }
  });
  document.getElementById("btn-reset").addEventListener("click", () => {
    if (!modeloActivoEl || !paginaActual) return;
    rotY = 0;
    escalaActual = paginaActual.escalaInicial;
    modeloActivoEl.setAttribute("rotation", `0 0 0`);
    modeloActivoEl.setAttribute("scale", `${escalaActual} ${escalaActual} ${escalaActual}`);
  });
}

function configurarGestosTactiles() {
  let startX = 0;
  let distInicial = 0;

  document.addEventListener("touchstart", e => {
    if (e.target.closest(".ui-layer")) return;
    if (e.touches.length === 1) {
      startX = e.touches[0].clientX;
    } else if (e.touches.length === 2) {
      distInicial = Math.hypot(
        e.touches[0].clientX - e.touches[1].clientX,
        e.touches[0].clientY - e.touches[1].clientY
      );
    }
  });

  document.addEventListener("touchmove", e => {
    if (!modeloActivoEl || e.target.closest(".ui-layer")) return;
    if (e.touches.length === 1) {
      const deltaX = e.touches[0].clientX - startX;
      startX = e.touches[0].clientX;
      rotY += deltaX * 0.6;
      modeloActivoEl.setAttribute("rotation", `0 ${rotY} 0`);
    } else if (e.touches.length === 2 && distInicial > 0) {
      const distActual = Math.hypot(
        e.touches[0].clientX - e.touches[1].clientX,
        e.touches[0].clientY - e.touches[1].clientY
      );
      const factor = distActual / distInicial;
      distInicial = distActual;
      escalaActual = Math.min(Math.max(escalaActual * factor, 0.1), 2.0);
      modeloActivoEl.setAttribute("scale", `${escalaActual} ${escalaActual} ${escalaActual}`);
    }
  });
}

iniciarApp();

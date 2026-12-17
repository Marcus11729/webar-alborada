let paginaActual = null;
let rigActivoEl = null;
let modeloActivoEl = null;
let rotY = 0;
let escalaActual = 0.9;
const cacheTexturas = {};

const audioEl = document.getElementById("ar-audio");
const btnAudio = document.getElementById("btn-audio");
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
  const targetsHTML = libro.paginas.map(p => {
    const rotInit = p.rotacionInicial || "90 0 0";
    const esc = p.escalaInicial || 0.9;
    return `
      <a-entity id="target-${p.targetIndex}" mindar-image-target="targetIndex: ${p.targetIndex}">
        <a-entity id="rig-${p.id}" position="0 0 0" rotation="${rotInit}" scale="${esc} ${esc} ${esc}">
          <a-gltf-model id="modelo-${p.id}" src="${p.modelo}" rotation="0 0 0"></a-gltf-model>
        </a-entity>
      </a-entity>
    `;
  }).join("");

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
      rigActivoEl = document.getElementById(`rig-${p.id}`);
      modeloActivoEl = document.getElementById(`modelo-${p.id}`);
      escalaActual = p.escalaInicial || 0.9;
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
  btnAudio.textContent = "🔊";

  // Construir paleta de colores / texturas
  colorPalette.innerHTML = "";
  const lista = pagina.variantes || [];
  lista.forEach(v => {
    const btn = document.createElement("button");
    btn.className = "color-dot";
    btn.style.backgroundColor = v.color;
    btn.addEventListener("click", () => aplicarVariante(v));
    colorPalette.appendChild(btn);
  });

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
    });
    li.appendChild(btn);
    indexList.appendChild(li);
  });
}

function aplicarVariante(variante) {
  if (!modeloActivoEl) return;
  const mesh = modeloActivoEl.getObject3D("mesh");
  if (!mesh) return;

  const aplicarEnNodo = (node, texturaObj) => {
    if (!node.material) return;
    if (texturaObj) {
      node.material.map = texturaObj;
      node.material.color.set("#ffffff");
    } else {
      node.material.map = null;
      node.material.color.set(variante.color);
    }
    node.material.needsUpdate = true;
  };

  const ejecutarCambio = (texturaObj) => {
    let encontroMalla = false;
    mesh.traverse(node => {
      if (node.isMesh && paginaActual.mallaEditable &&
          node.name.toLowerCase().includes(paginaActual.mallaEditable.toLowerCase())) {
        aplicarEnNodo(node, texturaObj);
        encontroMalla = true;
      }
    });
    if (!encontroMalla) {
      mesh.traverse(node => {
        if (node.isMesh) aplicarEnNodo(node, texturaObj);
      });
    }
  };

  if (variante.textura) {
    if (cacheTexturas[variante.textura]) {
      ejecutarCambio(cacheTexturas[variante.textura]);
    } else {
      const loader = new THREE.TextureLoader();
      loader.load(variante.textura, tex => {
        tex.flipY = false; // Obligatorio para modelos .glb
        if ("colorSpace" in tex) tex.colorSpace = THREE.SRGBColorSpace;
        cacheTexturas[variante.textura] = tex;
        ejecutarCambio(tex);
      });
    }
  } else {
    ejecutarCambio(null);
  }
}

function configurarControles() {
  document.getElementById("btn-menu").addEventListener("click", () => {
    indexDrawer.classList.toggle("hidden");
    infoCard.classList.add("hidden");
  });
  document.getElementById("btn-info").addEventListener("click", () => {
    infoCard.classList.toggle("hidden");
    indexDrawer.classList.add("hidden");
  });
  document.getElementById("btn-close-card").addEventListener("click", () => {
    infoCard.classList.add("hidden");
  });
  btnAudio.addEventListener("click", () => {
    if (audioEl.paused) {
      audioEl.play();
      btnAudio.textContent = "⏸️";
    } else {
      audioEl.pause();
      btnAudio.textContent = "🔊";
    }
  });
  audioEl.addEventListener("ended", () => {
    btnAudio.textContent = "🔊";
  });
  document.getElementById("btn-reset").addEventListener("click", () => {
    if (!rigActivoEl || !modeloActivoEl || !paginaActual) return;
    rotY = 0;
    escalaActual = paginaActual.escalaInicial || 0.9;
    modeloActivoEl.setAttribute("rotation", "0 0 0");
    rigActivoEl.setAttribute("scale", `${escalaActual} ${escalaActual} ${escalaActual}`);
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
    if (!rigActivoEl || !modeloActivoEl || e.target.closest(".ui-layer")) return;
    const escMin = paginaActual?.escalaMin || 0.2;
    const escMax = paginaActual?.escalaMax || 5.0;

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
      escalaActual = Math.min(Math.max(escalaActual * factor, escMin), escMax);
      rigActivoEl.setAttribute("scale", `${escalaActual} ${escalaActual} ${escalaActual}`);
    }
  });
}

iniciarApp();

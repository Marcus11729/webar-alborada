let paginaActual = null;
let rigActivoEl = null;
let modeloActivoEl = null;
let rotY = 0;
let rotX = 0;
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
const focusBanner = document.getElementById("focus-banner");
const busyIndicator = document.getElementById("busy-indicator");
const busyText = document.getElementById("busy-text");
let tareasPendientes = 0;
function mostrarCargando(texto) {
  tareasPendientes++;
  busyText.textContent = texto;
  busyIndicator.classList.remove("hidden");
}
function ocultarCargando() {
  tareasPendientes = Math.max(0, tareasPendientes - 1);
  if (tareasPendientes === 0) busyIndicator.classList.add("hidden");
}

const loadingOverlay = document.getElementById("loading-overlay");
const loadingText = document.getElementById("loading-text");
const errorOverlay = document.getElementById("error-overlay");
const errorText = document.getElementById("error-text");

function mostrarError(msg) {
  loadingOverlay.classList.add("hidden");
  errorText.textContent = msg;
  errorOverlay.classList.remove("hidden");
}
const btnRetry = document.getElementById("btn-retry");
if (btnRetry) btnRetry.addEventListener("click", () => location.reload());

async function iniciarApp() {
  try {
  const params = new URLSearchParams(window.location.search);
  const res = await fetch("catalogo.json", { cache: "no-store" });
  if (!res.ok) throw new Error("catalogo");
  const catalogo = await res.json();

  const libroId = params.get("libro") || Object.keys(catalogo)[0];
  const libro = catalogo[libroId] || catalogo[Object.keys(catalogo)[0]];
  const pagId = params.get("pag") || libro.paginas[0].id;

  construirIndice(libro, pagId);
  construirEscenaAR(libro);

  mostrarEstadoEscaneo();
  configurarControles();
  const esTactil = window.matchMedia("(pointer: coarse)").matches;
  hintText.textContent = esTactil
    ? "Arrastra para girar · pellizca para agrandar · doble toque para reiniciar"
    : "Arrastra para girar · scroll para agrandar · doble clic para reiniciar";
  configurarGestosTactiles();
  configurarMouse();
  } catch (e) {
    console.error("Error al iniciar la app RA:", e);
    mostrarError("No se pudo cargar el contenido (" + (e && e.message ? e.message : e) + "). Revisa tu conexión y vuelve a intentar.");
  }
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
      <a-light type="ambient" color="#ffffff" intensity="1.1"></a-light>
      <a-light type="directional" color="#ffffff" intensity="1.4" position="1 2 1"></a-light>
      <a-light type="directional" color="#ffffff" intensity="0.5" position="-1 1 -1"></a-light>
      ${targetsHTML}
    </a-scene>
  `;

  const sceneEl = document.querySelector("a-scene");
  sceneEl?.addEventListener("arReady", () => {
    loadingText.textContent = "Apunta tu cámara a la página del libro marcada para RA.";
    setTimeout(() => loadingOverlay.classList.add("hidden"), 1200);
  });
  sceneEl?.addEventListener("arError", () => {
    mostrarError("No se pudo usar la cámara. Revisa el permiso de cámara del navegador y vuelve a intentar.");
  });

  libro.paginas.forEach(p => {
    const modeloEl = document.getElementById(`modelo-${p.id}`);
    mostrarCargando("Cargando modelo 3D…");
    modeloEl?.addEventListener("model-loaded", () => {
      ocultarCargando();
      precargarTexturas(p);
    });
    modeloEl?.addEventListener("model-error", () => {
      ocultarCargando();
      mostrarError("No se pudo cargar el modelo 3D de esta página. Revisa tu conexión y vuelve a intentar.");
    });
    const targetEl = document.getElementById(`target-${p.targetIndex}`);
    targetEl?.addEventListener("targetFound", () => {
      seleccionarPaginaUI(p);
      rigActivoEl = document.getElementById(`rig-${p.id}`);
      modeloActivoEl = document.getElementById(`modelo-${p.id}`);
      escalaActual = p.escalaInicial || 0.9;
      rotX = 0; rotY = 0;
      hintText.classList.remove("hidden");
      colorPalette.classList.remove("hidden");
      focusBanner.classList.add("hidden");
    });
    targetEl?.addEventListener("targetLost", () => {
      hintText.classList.add("hidden");
      colorPalette.classList.add("hidden");
      audioEl.pause();
      btnAudio.textContent = "🔊";
      rigActivoEl = null;
      modeloActivoEl = null;
      mostrarEstadoEscaneo();
    });
  });
}

function mostrarEstadoEscaneo() {
  paginaActual = null;
  cardTitle.textContent = "Escanea una página";
  cardDesc.textContent = "Apunta tu cámara a una página del libro marcada para RA para ver su descripción.";
  audioEl.pause();
  audioEl.removeAttribute("src");
  audioEl.load();
  btnAudio.textContent = "🔊";
  colorPalette.innerHTML = "";
  colorPalette.classList.add("hidden");
}

function seleccionarPaginaUI(pagina) {
  paginaActual = pagina;
  cardTitle.textContent = pagina.titulo;
  cardDesc.textContent = pagina.descripcion;

  audioEl.pause();
  audioEl.removeAttribute("src");
  audioEl.load();
  btnAudio.textContent = "🔊";

  // Construir paleta de colores / texturas (oculta hasta detectar la página)
  colorPalette.innerHTML = "";
  if (!modeloActivoEl) colorPalette.classList.add("hidden");
  const lista = pagina.variantes || [];
  lista.forEach(v => {
    const btn = document.createElement("button");
    btn.className = "color-dot";
    btn.style.backgroundColor = v.color;
    btn.setAttribute("aria-label", "Cambiar color del modelo a " + v.color);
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
      indexDrawer.classList.add("hidden");
      focusBanner.textContent = "Apunta tu cámara a la página " + p.id + " del libro";
      focusBanner.classList.remove("hidden");
      document.querySelectorAll("#index-list button").forEach(b => {
        b.classList.toggle("active", b.dataset.pagId === p.id);
      });
    });
    li.appendChild(btn);
    indexList.appendChild(li);
  });
}

function precargarTexturas(pagina) {
  (pagina.variantes || []).forEach(v => {
    if (!v.textura || cacheTexturas[v.textura]) return;
    new THREE.TextureLoader().load(v.textura, tex => {
      tex.flipY = false;
      if ("colorSpace" in tex) tex.colorSpace = THREE.SRGBColorSpace;
      cacheTexturas[v.textura] = tex;
    });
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
      mostrarCargando("Aplicando textura…");
      colorPalette.classList.add("busy");
      const loader = new THREE.TextureLoader();
      loader.load(variante.textura, tex => {
        tex.flipY = false; // Obligatorio para modelos .glb
        if ("colorSpace" in tex) tex.colorSpace = THREE.SRGBColorSpace;
        cacheTexturas[variante.textura] = tex;
        ejecutarCambio(tex);
        colorPalette.classList.remove("busy");
        ocultarCargando();
      }, undefined, () => {
        colorPalette.classList.remove("busy");
        ocultarCargando();
        mostrarError("No se pudo cargar la textura. Revisa tu conexión y vuelve a intentar.");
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
    if (!paginaActual) {
      focusBanner.textContent = "Escanea una página para reproducir el audio";
      focusBanner.classList.remove("hidden");
      setTimeout(() => focusBanner.classList.add("hidden"), 2500);
      return;
    }
    if (audioEl.paused) {
      if (!audioEl.src) audioEl.src = paginaActual.audio;
      audioEl.play().catch(() => mostrarError("No se pudo reproducir el audio de esta página."));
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
    rotY = 0; rotX = 0;
    escalaActual = paginaActual.escalaInicial || 0.9;
    modeloActivoEl.setAttribute("rotation", "0 0 0");
    rigActivoEl.setAttribute("scale", `${escalaActual} ${escalaActual} ${escalaActual}`);
  });
}

function configurarGestosTactiles() {
  let startX = 0, startY = 0, distInicial = 0, anguloInicial = 0, ultimoToque = 0;

  const angulo = (t1, t2) => Math.atan2(t2.clientY - t1.clientY, t2.clientX - t1.clientX) * 180 / Math.PI;
  const aplicarRotacion = () => {
    if (modeloActivoEl) modeloActivoEl.setAttribute("rotation", `${rotX} ${rotY} 0`);
  };

  document.addEventListener("touchstart", e => {
    if (e.target.closest(".ui-layer")) return;
    if (e.touches.length === 1) {
      startX = e.touches[0].clientX;
      startY = e.touches[0].clientY;
      const ahora = Date.now();
      if (ahora - ultimoToque < 300 && rigActivoEl && modeloActivoEl && paginaActual) {
        rotX = 0; rotY = 0;
        escalaActual = paginaActual.escalaInicial || 0.9;
        aplicarRotacion();
        rigActivoEl.setAttribute("scale", `${escalaActual} ${escalaActual} ${escalaActual}`);
      }
      ultimoToque = ahora;
    } else if (e.touches.length === 2) {
      distInicial = Math.hypot(
        e.touches[0].clientX - e.touches[1].clientX,
        e.touches[0].clientY - e.touches[1].clientY
      );
      anguloInicial = angulo(e.touches[0], e.touches[1]);
    }
  }, { passive: false });

  document.addEventListener("touchmove", e => {
    if (!rigActivoEl || !modeloActivoEl || e.target.closest(".ui-layer")) return;
    e.preventDefault();
    const escMin = paginaActual?.escalaMin || 0.2;
    const escMax = paginaActual?.escalaMax || 5.0;

    if (e.touches.length === 1) {
      const deltaX = e.touches[0].clientX - startX;
      const deltaY = e.touches[0].clientY - startY;
      startX = e.touches[0].clientX;
      startY = e.touches[0].clientY;
      rotY += deltaX * 0.6;
      rotX = Math.max(-60, Math.min(60, rotX + deltaY * 0.4));
      aplicarRotacion();
    } else if (e.touches.length === 2 && distInicial > 0) {
      const distActual = Math.hypot(
        e.touches[0].clientX - e.touches[1].clientX,
        e.touches[0].clientY - e.touches[1].clientY
      );
      const factor = distActual / distInicial;
      distInicial = distActual;
      escalaActual = Math.min(Math.max(escalaActual * factor, escMin), escMax);
      rigActivoEl.setAttribute("scale", `${escalaActual} ${escalaActual} ${escalaActual}`);
      const anguloActual = angulo(e.touches[0], e.touches[1]);
      rotY += (anguloActual - anguloInicial);
      anguloInicial = anguloActual;
      aplicarRotacion();
    }
  }, { passive: false });
}

function configurarMouse() {
  let arrastrando = false, startX = 0, startY = 0;
  const aplicarRotacion = () => {
    if (modeloActivoEl) modeloActivoEl.setAttribute("rotation", `${rotX} ${rotY} 0`);
  };
  document.addEventListener("mousedown", e => {
    if (e.target.closest(".ui-layer")) return;
    arrastrando = true;
    startX = e.clientX; startY = e.clientY;
  });
  document.addEventListener("mousemove", e => {
    if (!arrastrando || !rigActivoEl || !modeloActivoEl) return;
    rotY += (e.clientX - startX) * 0.6;
    rotX = Math.max(-60, Math.min(60, rotX + (e.clientY - startY) * 0.4));
    startX = e.clientX; startY = e.clientY;
    aplicarRotacion();
  });
  document.addEventListener("mouseup", () => { arrastrando = false; });
  document.addEventListener("wheel", e => {
    if (!rigActivoEl || !modeloActivoEl || e.target.closest(".ui-layer")) return;
    e.preventDefault();
    const escMin = paginaActual?.escalaMin || 0.2;
    const escMax = paginaActual?.escalaMax || 5.0;
    const factor = e.deltaY < 0 ? 1.1 : 0.9;
    escalaActual = Math.min(Math.max(escalaActual * factor, escMin), escMax);
    rigActivoEl.setAttribute("scale", `${escalaActual} ${escalaActual} ${escalaActual}`);
  }, { passive: false });
  document.addEventListener("dblclick", e => {
    if (e.target.closest(".ui-layer") || !rigActivoEl || !modeloActivoEl || !paginaActual) return;
    rotX = 0; rotY = 0;
    escalaActual = paginaActual.escalaInicial || 0.9;
    aplicarRotacion();
    rigActivoEl.setAttribute("scale", `${escalaActual} ${escalaActual} ${escalaActual}`);
  });
}

iniciarApp();

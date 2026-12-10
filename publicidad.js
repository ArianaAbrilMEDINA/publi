document.addEventListener("DOMContentLoaded", function () {
  function leerJSONSeguro(clave, fallback) {
    try {
      const raw = localStorage.getItem(clave);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw);
      return parsed ?? fallback;
    } catch (e) {
      localStorage.removeItem(clave);
      return fallback;
    }
  }

  // ===== Estado en localStorage =====
  let materiasData = leerJSONSeguro("um_pub_2023_materiasData", null);
  if (!materiasData || typeof materiasData !== "object") {
    materiasData = {};
  }

  let optativasCustom = leerJSONSeguro("um_pub_2023_optativasCustom", null);
  if (!Array.isArray(optativasCustom)) {
    optativasCustom = [];
  }

  let aplazosEnEdicion = [];

  // ===== Modales Bootstrap =====
  const modalDetalle = new bootstrap.Modal(document.getElementById("modalDetalleMateria"));
  const modalAgregar = new bootstrap.Modal(document.getElementById("modalAgregarMateria"));

  // ===== Guardar nombres originales =====
  document.querySelectorAll(".ad-card").forEach(btn => {
    btn.dataset.nombreOriginal = btn.textContent.trim();
  });

  // ===== Renderizar Optativas Agregadas =====
  function renderOptativasCustom() {
    const contenedor = document.getElementById("contenedorOptativasCustom");
    if (!contenedor) return;
    contenedor.innerHTML = "";

    optativasCustom.forEach(opt => {
      const col = document.createElement("div");
      col.className = "col-md-6 col-lg-3";

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "ad-card card-custom btn-electiva";
      btn.dataset.id = opt.id;
      btn.dataset.codigo = "OPT";
      btn.dataset.custom = "true";
      btn.dataset.nombreOriginal = opt.nombre;
      btn.dataset.reqLabel = "Optativa";

      btn.addEventListener("click", () => abrirModalEdicion(opt.id, opt.nombre, true, "OPT"));
      col.appendChild(btn);
      contenedor.appendChild(col);
    });
  }

  // ===== Renderizar Tarjetas =====
  function renderizarBotones() {
    const allCards = document.querySelectorAll(".ad-card");

    allCards.forEach(btn => {
      const id = btn.dataset.id;
      if (!id) return;

      const nombre = btn.dataset.nombreOriginal || btn.textContent.trim();
      const codigo = btn.dataset.codigo || id;
      const reqLabel = btn.dataset.reqLabel || "";

      const info = materiasData[id] || {
        estado: "pendiente",
        cuentaPromedio: true,
        aplazos: []
      };

      btn.innerHTML = "";

      const topRow = document.createElement("div");
      topRow.className = "ad-top";
      topRow.innerHTML = `
        <span>Cód. ${codigo}</span>
        <span>${reqLabel}</span>
      `;
      btn.appendChild(topRow);

      const titleEl = document.createElement("div");
      titleEl.className = "ad-name";
      titleEl.textContent = nombre;
      btn.appendChild(titleEl);

      btn.classList.remove("aprobada", "cursando");
      const pills = document.createElement("div");
      pills.className = "ad-pills";

      if (info.estado === "aprobada") {
        btn.classList.add("aprobada");
        const p = document.createElement("span");
        p.className = "ad-pill pill-ok";
        const textoNota = info.nota ? `: ${info.nota}` : "";
        const sinProm = info.cuentaPromedio === false ? " · sin prom." : "";
        p.textContent = `✓ ${info.tipo || "Aprobada"}${textoNota}${sinProm}`;
        pills.appendChild(p);
      } else if (info.estado === "cursando") {
        btn.classList.add("cursando");
        const p = document.createElement("span");
        p.className = "ad-pill pill-cur";
        p.textContent = "Cursando ahora";
        pills.appendChild(p);
      } else if (info.planCuatri || info.planAnio) {
        const p = document.createElement("span");
        p.className = "ad-pill pill-plan";
        p.textContent = `Plan: ${[info.planCuatri, info.planAnio].filter(Boolean).join(" - ")}`;
        pills.appendChild(p);
      }

      if (Array.isArray(info.aplazos) && info.aplazos.length > 0) {
        const pAp = document.createElement("span");
        pAp.className = "ad-pill pill-aplazo";
        pAp.textContent = `Aplazo: ${info.aplazos.join(", ")}`;
        pills.appendChild(pAp);
      }

      if (pills.children.length > 0) {
        btn.appendChild(pills);
      }
    });
  }

  // ===== Desbloqueos según correlatividades =====
  function actualizarDesbloqueos() {
    const allCards = document.querySelectorAll(".ad-card");

    allCards.forEach(button => {
      const dependsOn = button.dataset.dependsOn;
      if (!dependsOn) return;

      const deps = dependsOn.split(",").map(dep => dep.trim()).filter(Boolean);
      const depsOK = deps.every(depId => materiasData[depId]?.estado === "aprobada");

      button.disabled = !depsOK;
      button.classList.toggle("disabled", !depsOK);
    });
  }

  // ===== Estadísticas: Progreso, Electivas y Promedios =====
  function actualizarEstadisticas() {
    const obligatoriasBtns = Array.from(document.querySelectorAll(".obligatoria"));
    const obligAprobadas = obligatoriasBtns.filter(btn => materiasData[btn.dataset.id]?.estado === "aprobada").length;

    const electivasBtns = Array.from(document.querySelectorAll(".btn-electiva"));
    const electivasAprobadasReal = electivasBtns.filter(btn => materiasData[btn.dataset.id]?.estado === "aprobada").length;
    const electivasCupo = Math.min(electivasAprobadasReal, 3);

    const totalPlan = obligatoriasBtns.length + 3; // 36 obligatorias + 3 electivas
    const completadasPlan = obligAprobadas + electivasCupo;
    const pct = totalPlan === 0 ? 0 : Math.min(100, Math.round((completadasPlan / totalPlan) * 100));

    const barra = document.getElementById("progresoInterno");
    if (barra) {
      barra.style.width = `${pct}%`;
      barra.textContent = `${pct}%`;
    }

    const textoProg = document.getElementById("textoProgresoGeneral");
    if (textoProg) {
      textoProg.textContent = `${completadasPlan}/${totalPlan} (${pct}%)`;
    }

    const countObligEl = document.getElementById("countObligatorias");
    if (countObligEl) countObligEl.textContent = `${obligAprobadas}/${obligatoriasBtns.length}`;

    const countElecEl = document.getElementById("countElectivas");
    if (countElecEl) countElecEl.textContent = `${electivasCupo}/3`;

    const badgeElec = document.getElementById("badgeElectivasEstado");
    if (badgeElec) {
      badgeElec.textContent = `${electivasCupo} / 3 Electivas aprobadas${electivasAprobadasReal > 3 ? ` (${electivasAprobadasReal} total)` : ""}`;
    }

    let sumaAprobadas = 0;
    let cantAprobadas = 0;
    let sumaAplazos = 0;
    let cantAplazos = 0;
    let totalAprobadas = 0;
    let totalCursando = 0;

    Object.entries(materiasData).forEach(([, m]) => {
      const cuentaProm = m.cuentaPromedio !== undefined ? m.cuentaPromedio : true;

      if (m.estado === "cursando") {
        totalCursando++;
      }

      if (m.estado === "aprobada") {
        totalAprobadas++;
        const n = parseFloat(m.nota);
        if (!isNaN(n) && cuentaProm) {
          sumaAprobadas += n;
          cantAprobadas++;
        }
      }

      if (cuentaProm && Array.isArray(m.aplazos)) {
        m.aplazos.forEach(ap => {
          const val = parseFloat(ap);
          if (!isNaN(val)) {
            sumaAplazos += val;
            cantAplazos++;
          }
        });
      }
    });

    const contadorEl = document.getElementById("contadorAprobadas");
    if (contadorEl) contadorEl.textContent = totalAprobadas;

    const cursandoEl = document.getElementById("contadorCursando");
    if (cursandoEl) cursandoEl.textContent = totalCursando;

    const promSinEl = document.getElementById("promedioSinAplazos");
    if (promSinEl) {
      promSinEl.textContent = cantAprobadas > 0 ? (sumaAprobadas / cantAprobadas).toFixed(2) : "-";
    }

    const promConEl = document.getElementById("promedioConAplazos");
    const totalNotasConAplazos = cantAprobadas + cantAplazos;
    if (promConEl) {
      promConEl.textContent = totalNotasConAplazos > 0
        ? ((sumaAprobadas + sumaAplazos) / totalNotasConAplazos).toFixed(2)
        : "-";
    }
  }

  // ===== Modal de Aplazos =====
  function renderListaAplazosModal() {
    const cont = document.getElementById("listaAplazosMateria");
    if (!cont) return;
    cont.innerHTML = "";

    aplazosEnEdicion.forEach((notaAplazo, idx) => {
      const chip = document.createElement("span");
      chip.className = "badge bg-danger d-inline-flex align-items-center gap-1";
      chip.innerHTML = `Nota: ${notaAplazo} <button type="button" class="btn-close btn-close-white" style="font-size: 0.6rem;" aria-label="Quitar"></button>`;
      chip.querySelector("button").addEventListener("click", () => {
        aplazosEnEdicion.splice(idx, 1);
        renderListaAplazosModal();
      });
      cont.appendChild(chip);
    });
  }

  // ===== Abrir Modal de Edición =====
  function abrirModalEdicion(id, nombre, esCustom, codigo) {
    const info = materiasData[id] || {
      estado: "pendiente",
      tipo: "Promoción",
      nota: "",
      planCuatri: "",
      planAnio: "",
      cuentaPromedio: true,
      aplazos: []
    };

    aplazosEnEdicion = Array.isArray(info.aplazos) ? [...info.aplazos] : [];

    document.getElementById("editMateriaId").value = id;
    document.getElementById("modalMateriaCodigo").textContent = `Código ${codigo || id}`;
    document.getElementById("modalMateriaTitulo").textContent = nombre;
    document.getElementById("editEstado").value = info.estado || "pendiente";
    document.getElementById("editTipoAprobacion").value = info.tipo || "Promoción";
    document.getElementById("editNota").value = info.nota || "";
    document.getElementById("editPlanCuatri").value = info.planCuatri || "";
    document.getElementById("editPlanAnio").value = info.planAnio || "";

    const checkProm = document.getElementById("editCuentaPromedio");
    if (checkProm) {
      checkProm.checked = info.cuentaPromedio !== undefined ? info.cuentaPromedio : true;
    }

    const inputAplazo = document.getElementById("inputNuevoAplazo");
    if (inputAplazo) inputAplazo.value = "";
    renderListaAplazosModal();

    document.getElementById("bloqueEliminarCustom").style.display = esCustom ? "block" : "none";
    actualizarVisibilidadCamposModal();
    modalDetalle.show();
  }

  function actualizarVisibilidadCamposModal() {
    const estado = document.getElementById("editEstado").value;
    document.getElementById("bloqueAprobada").style.display = estado === "aprobada" ? "block" : "none";
    document.getElementById("bloquePlanificacion").style.display = estado !== "aprobada" ? "block" : "none";
  }

  document.getElementById("editEstado").addEventListener("change", actualizarVisibilidadCamposModal);

  const btnAgregarAplazo = document.getElementById("btnAgregarAplazo");
  if (btnAgregarAplazo) {
    btnAgregarAplazo.addEventListener("click", () => {
      const input = document.getElementById("inputNuevoAplazo");
      const val = parseFloat(input.value);
      if (isNaN(val) || val < 1 || val >= 4) {
        return alert("Ingresá una nota de aplazo válida (entre 1 y 3.5).");
      }
      aplazosEnEdicion.push(val);
      input.value = "";
      renderListaAplazosModal();
    });
  }

  document.getElementById("btnGuardarDetalle").addEventListener("click", () => {
    const id = document.getElementById("editMateriaId").value;
    const estado = document.getElementById("editEstado").value;
    const checkProm = document.getElementById("editCuentaPromedio");

    materiasData[id] = {
      estado,
      tipo: document.getElementById("editTipoAprobacion").value,
      nota: document.getElementById("editNota").value,
      planCuatri: document.getElementById("editPlanCuatri").value,
      planAnio: document.getElementById("editPlanAnio").value,
      cuentaPromedio: checkProm ? checkProm.checked : true,
      aplazos: [...aplazosEnEdicion]
    };

    localStorage.setItem("um_pub_2023_materiasData", JSON.stringify(materiasData));
    modalDetalle.hide();
    refrescarTodo();
  });

  document.getElementById("btnEliminarCustom").addEventListener("click", () => {
    const id = document.getElementById("editMateriaId").value;
    optativasCustom = optativasCustom.filter(o => o.id !== id);
    delete materiasData[id];
    localStorage.setItem("um_pub_2023_optativasCustom", JSON.stringify(optativasCustom));
    localStorage.setItem("um_pub_2023_materiasData", JSON.stringify(materiasData));
    modalDetalle.hide();
    refrescarTodo();
  });

  // ===== Crear nueva Optativa =====
  document.getElementById("btnCrearMateria").addEventListener("click", () => {
    const nombre = document.getElementById("nuevaMateriaNombre").value.trim();
    if (!nombre) return alert("Por favor escribí un nombre para la asignatura.");

    const nuevoId = "um_pub_opt_" + Date.now();
    const cuatri = document.getElementById("nuevaMateriaCuatri").value;
    const anio = document.getElementById("nuevaMateriaAnio").value;

    optativasCustom.push({ id: nuevoId, nombre });
    materiasData[nuevoId] = {
      estado: "pendiente",
      planCuatri: cuatri,
      planAnio: anio,
      cuentaPromedio: true,
      aplazos: []
    };

    localStorage.setItem("um_pub_2023_optativasCustom", JSON.stringify(optativasCustom));
    localStorage.setItem("um_pub_2023_materiasData", JSON.stringify(materiasData));

    document.getElementById("nuevaMateriaNombre").value = "";
    modalAgregar.hide();
    refrescarTodo();
  });

  // ===== Vista de Planificación =====
  document.getElementById("btnVerPlanificacion").addEventListener("click", () => {
    const cuerpo = document.getElementById("cuerpoPlanificacion");
    const grupos = {};

    document.querySelectorAll(".ad-card").forEach(btn => {
      const id = btn.dataset.id;
      const nombre = btn.dataset.nombreOriginal;
      const codigo = btn.dataset.codigo;
      const info = materiasData[id];

      if (info && info.estado !== "aprobada" && (info.planAnio || info.planCuatri)) {
        const clave = `${info.planAnio || "Sin año"} - ${info.planCuatri || "Sin cuatri"}`;
        if (!grupos[clave]) grupos[clave] = [];
        grupos[clave].push({ nombre, codigo, cursando: info.estado === "cursando" });
      }
    });

    const clavesOrdenadas = Object.keys(grupos).sort();
    if (clavesOrdenadas.length === 0) {
      cuerpo.innerHTML = `<p class="text-center text-muted my-4">Todavía no asignaste cuatrimestre/año a ninguna asignatura pendiente. Hacé clic en cualquiera para planificarla.</p>`;
      return;
    }

    let html = `<div class="row g-3">`;
    clavesOrdenadas.forEach(clave => {
      html += `
        <div class="col-md-6">
          <div class="plan-card">
            <h6>📅 ${clave}</h6>
            <ul class="list-unstyled mb-0">
              ${grupos[clave].map(m => `
                <li class="py-1 border-bottom d-flex justify-content-between align-items-center">
                  <span><small class="text-muted">[${m.codigo}]</small> ${m.nombre}</span>
                  ${m.cursando ? '<span class="badge bg-warning text-dark">Cursando</span>' : ''}
                </li>
              `).join("")}
            </ul>
          </div>
        </div>
      `;
    });
    html += `</div>`;
    cuerpo.innerHTML = html;
  });

  // ===== Listeners en tarjetas fijas =====
  document.querySelectorAll(".ad-card").forEach(button => {
    button.addEventListener("click", function () {
      if (button.disabled) return;
      abrirModalEdicion(button.dataset.id, button.dataset.nombreOriginal, false, button.dataset.codigo);
    });
  });

  // ===== Reiniciar datos =====
  document.getElementById("btnResetDatos").addEventListener("click", () => {
    if (confirm("¿Querés reiniciar todos los datos guardados de Publicidad (UM)?")) {
      localStorage.removeItem("um_pub_2023_materiasData");
      localStorage.removeItem("um_pub_2023_optativasCustom");
      location.reload();
    }
  });

  function refrescarTodo() {
    renderOptativasCustom();
    renderizarBotones();
    actualizarDesbloqueos();
    actualizarEstadisticas();
  }

  refrescarTodo();
});

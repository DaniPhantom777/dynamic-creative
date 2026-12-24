/**
 * DYNAMIC CREATIVE — RENDERIZADOR DEL PORTAFOLIO (MODO VISTA PREVIA LOCAL)
 * - Lee los datos desde portafolio-data.js (sin modificar css/main.css ni js/app.js).
 * - Ordena las marcas poniendo primero MARCAS_PRIMERO (sin distinguir mayúsculas ni tildes)
 *   y luego de mayor a menor cantidad de piezas (imágenes + videos).
 * - En works-masonry.html: tarjetas Masonry con portada (loading="lazy" decoding="async"),
 *   nombre de la marca y conteo ("X imágenes · Y videos").
 * - En project-details.html: pestañas separadas "Imágenes (N)" y "Videos (N)" (oculta la de
 *   videos si N=0), muestra las primeras 12 piezas de cada grupo + botón "Ver todas (N)",
 *   abre imágenes grandes con Magnific Popup (modo galería con flechas, teclado y cerrar)
 *   y abre videos en ventana emergente Magnific Popup con controles, preload="metadata" y sin autoplay.
 */
(function () {
  "use strict";

  var config = window.PORTAFOLIO_CONFIG || {
    modoVistaPreviaLocal: true,
    avisoTexto: "Vista previa local: no publicar",
    maxPiezasPorMarca: 12,
    marcasPrimero: window.MARCAS_PRIMERO || ["Marca Sagrada"],
    basePath: "portafolio-local"
  };

  var rawMarcas = window.PORTAFOLIO_MARCAS || [];
  window.PORTAFOLIO_ERRORES_RUNTIME = [];

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function normalizeText(str) {
    if (!str) return "";
    return String(str)
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .trim();
  }

  // Asegura codificación segmento por segmento con encodeURIComponent si hubiera rutas sin codificar
  function ensureEncodedSrc(src) {
    if (!src) return "";
    var parts = String(src).replace(/\\/g, "/").split("/");
    var encoded = [];
    for (var i = 0; i < parts.length; i++) {
      try {
        encoded.push(encodeURIComponent(decodeURIComponent(parts[i])));
      } catch (e) {
        encoded.push(encodeURIComponent(parts[i]));
      }
    }
    return encoded.join("/");
  }

  // Ordenar marcas según MARCAS_PRIMERO (sin tildes ni mayúsculas) y luego por totalPiezas descendente
  function sortBrands(list) {
    var prioList = (window.MARCAS_PRIMERO || config.marcasPrimero || ["Marca Sagrada"]).map(normalizeText);
    return list.slice().sort(function (a, b) {
      var normNameA = normalizeText(a.nombre);
      var normFolderA = normalizeText(a.carpeta);
      var normNameB = normalizeText(b.nombre);
      var normFolderB = normalizeText(b.carpeta);

      var idxA = -1;
      var idxB = -1;
      for (var i = 0; i < prioList.length; i++) {
        if (idxA === -1 && (prioList[i] === normNameA || prioList[i] === normFolderA)) idxA = i;
        if (idxB === -1 && (prioList[i] === normNameB || prioList[i] === normFolderB)) idxB = i;
      }

      if (idxA !== -1 && idxB === -1) return -1;
      if (idxA === -1 && idxB !== -1) return 1;
      if (idxA !== -1 && idxB !== -1 && idxA !== idxB) return idxA - idxB;

      var totalA = (a.totalPiezas != null) ? a.totalPiezas : ((a.imagenes ? a.imagenes.length : 0) + (a.videos ? a.videos.length : 0));
      var totalB = (b.totalPiezas != null) ? b.totalPiezas : ((b.imagenes ? b.imagenes.length : 0) + (b.videos ? b.videos.length : 0));
      if (totalB !== totalA) return totalB - totalA;

      return normNameA.localeCompare(normNameB);
    });
  }

  var marcas = sortBrands(rawMarcas);

  function formatCountLabel(imgCount, vidCount) {
    var imgTxt = imgCount + (imgCount === 1 ? " imagen" : " imágenes");
    var vidTxt = vidCount + (vidCount === 1 ? " video" : " videos");
    return imgTxt + " · " + vidTxt;
  }

  function refreshRayoLayouts() {
    var galleryEl = document.querySelector(".mxd-projects-masonry__gallery");
    if (galleryEl && window.Masonry && typeof window.Masonry.data === "function") {
      var msnry = window.Masonry.data(galleryEl);
      if (msnry) {
        if (typeof msnry.reloadItems === "function") msnry.reloadItems();
        if (typeof msnry.layout === "function") msnry.layout();
      }
    }
    if (window.ScrollTrigger && typeof window.ScrollTrigger.refresh === "function") {
      window.ScrollTrigger.refresh();
    }
  }

  // Manejador silencioso para portadas faltantes en works-masonry.html (cero errores en consola)
  window.dcHandleCoverLoad = function (imgEl) {
    if (!imgEl) return;
    var wrap = imgEl.closest ? imgEl.closest(".dc-masonry-preview") : imgEl.parentNode;
    if (wrap) {
      wrap.classList.remove("is-cover-missing");
      wrap.classList.add("is-cover-loaded");
    }
    refreshRayoLayouts();
  };

  window.dcHandleCoverError = function (imgEl) {
    if (!imgEl || imgEl.dataset.errorHandled === "1") return;
    imgEl.dataset.errorHandled = "1";
    imgEl.onerror = null;
    imgEl.style.display = "none";
    var wrap = imgEl.closest ? imgEl.closest(".dc-masonry-preview") : imgEl.parentNode;
    if (wrap) {
      wrap.classList.add("is-cover-missing");
      wrap.classList.remove("is-cover-loaded");
    }
    refreshRayoLayouts();
  };

  window.dcHandleCoverLogoError = function (logoEl) {
    if (!logoEl || logoEl.dataset.errorHandled === "1") return;
    logoEl.dataset.errorHandled = "1";
    logoEl.onerror = null;
    logoEl.style.display = "none";
    var fallback = logoEl.parentNode;
    if (fallback) {
      var backupName = fallback.querySelector(".dc-cover-fallback__name");
      if (backupName) backupName.classList.remove("is-logo-backup");
    }
  };

  // Manejador global para imágenes que fallen al cargar en project-details.html
  window.dcHandleImgError = function (imgEl) {
    if (!imgEl || imgEl.dataset.errorHandled === "1") return;
    imgEl.dataset.errorHandled = "1";
    var failedSrc = imgEl.getAttribute("src") || "";
    var fileLabel = imgEl.getAttribute("data-file-name") || failedSrc;
    window.PORTAFOLIO_ERRORES_RUNTIME.push(failedSrc);
    console.warn("[Portafolio Dynamic Creative] Imagen no disponible:", failedSrc);

    var fallback = document.createElement("div");
    fallback.className = "dc-img-error-fallback";
    fallback.innerHTML =
      '<i class="ph-duotone ph-image-broken"></i>' +
      '<span class="dc-img-error-fallback__title">Vista previa no disponible</span>' +
      '<span class="dc-img-error-fallback__file">' + escapeHtml(fileLabel) + "</span>";

    if (imgEl.parentNode) {
      imgEl.style.display = "none";
      imgEl.parentNode.insertBefore(fallback, imgEl);
    }
    refreshRayoLayouts();
  };

  // Inicializa las animaciones GSAP de entrada de Rayo para elementos inyectados dinámicamente
  function initDynamicGsapAnimations(container) {
    if (!window.gsap || !window.ScrollTrigger) return;
    var root = container || document;

    var inUpEls = root.querySelectorAll(".dc-dyn-anim-up:not([data-gsap-bound])");
    inUpEls.forEach(function (el) {
      el.setAttribute("data-gsap-bound", "1");
      window.gsap.fromTo(
        el,
        { opacity: 0, y: 40 },
        {
          opacity: 1,
          y: 0,
          duration: 0.65,
          ease: "sine.out",
          scrollTrigger: {
            trigger: el,
            start: "top 92%",
            toggleActions: "play none none none"
          }
        }
      );
    });
  }

  // Inicializa Magnific Popup (modo galería para imágenes + ventana emergente con controles para videos)
  function initMagnificPopups() {
    if (!window.jQuery || !window.jQuery.fn.magnificPopup) return;
    var $ = window.jQuery;

    // 1. Lightbox de imágenes en modo galería (con flechas, teclado y botón de cerrar)
    var $imgContainer = $("#dc-project-cards-imagenes");
    if ($imgContainer.length) {
      $imgContainer.magnificPopup({
        delegate: "a.dc-popup-image-link",
        type: "image",
        mainClass: "mfp-fade dc-mfp-gallery",
        removalDelay: 160,
        preloader: true,
        fixedContentPos: true,
        closeOnContentClick: false,
        closeBtnInside: false,
        gallery: {
          enabled: true,
          navigateByImgClick: true,
          preload: [0, 2],
          tPrev: "Anterior (Flecha izquierda)",
          tNext: "Siguiente (Flecha derecha)",
          tCounter: "%curr% de %total%"
        },
        image: {
          verticalFit: true,
          titleSrc: function (item) {
            return item.el.attr("data-caption") || item.el.attr("title") || "";
          },
          tError: '<a href="%url%">La imagen</a> no pudo cargarse.'
        },
        callbacks: {
          beforeOpen: function () {
            $("body").addClass("overflow-hidden");
            if (window.lenis && typeof window.lenis.stop === "function") window.lenis.stop();
          },
          close: function () {
            $("body").removeClass("overflow-hidden");
            if (window.lenis && typeof window.lenis.start === "function") window.lenis.start();
          }
        }
      });
    }

    // 2. Ventana emergente para videos (con controles, preload="metadata" y SIN autoplay)
    $("a.dc-popup-video-link").off("click.dcVideoPopup").on("click.dcVideoPopup", function (e) {
      e.preventDefault();
      var videoSrc = $(this).attr("data-video-src") || $(this).attr("href");
      var videoTitle = $(this).attr("data-caption") || "";

      var modalHtml =
        '<div class="dc-video-modal">' +
        '<div class="dc-video-modal__frame">' +
        '<video class="dc-video-modal__player" src="' +
        escapeHtml(videoSrc) +
        '" controls preload="metadata" playsinline></video>' +
        "</div>" +
        '<div class="dc-video-modal__caption">' +
        escapeHtml(videoTitle) +
        "</div>" +
        "</div>";

      $.magnificPopup.open({
        items: {
          src: modalHtml,
          type: "inline"
        },
        mainClass: "mfp-fade dc-mfp-video",
        removalDelay: 160,
        preloader: false,
        fixedContentPos: true,
        closeOnBgClick: true,
        closeBtnInside: false,
        callbacks: {
          beforeOpen: function () {
            $("body").addClass("overflow-hidden");
            if (window.lenis && typeof window.lenis.stop === "function") window.lenis.stop();
          },
          beforeClose: function () {
            // Detener el video al cerrar el popup
            var vid = document.querySelector(".dc-video-modal__player");
            if (vid && typeof vid.pause === "function") {
              vid.pause();
              vid.removeAttribute("src");
              vid.load();
            }
          },
          close: function () {
            $("body").removeClass("overflow-hidden");
            if (window.lenis && typeof window.lenis.start === "function") window.lenis.start();
          }
        }
      });
    });
  }

  // ============================================================================
  // 1. PÁGINA DE PORTAFOLIO (works-masonry.html)
  // ============================================================================
  var masonryGallery = document.getElementById("dc-masonry-gallery");
  if (masonryGallery && marcas.length > 0) {
    var totalBrandsBtn = document.getElementById("dc-total-brands-pill");
    if (totalBrandsBtn) {
      totalBrandsBtn.textContent = "Todas las marcas (" + marcas.length + ")";
    }

    var cardsHtml = "";
    for (var i = 0; i < marcas.length; i++) {
      var m = marcas[i];
      var imgList = m.imagenes || [];
      var vidList = m.videos || [];
      var imgCount = m.totalImagenes != null ? m.totalImagenes : imgList.length;
      var vidCount = m.totalVideos != null ? m.totalVideos : vidList.length;

      // Portada manual única desde portadas/<slug>.webp (nunca usa imágenes al azar ni videos)
      var portadaPath = typeof m.portada === "string" ? m.portada.trim() : "";
      var portadaSrc = portadaPath ? ensureEncodedSrc(portadaPath) : "";
      var logoPath = typeof m.logo === "string" ? m.logo.trim() : "";
      var logoSrc = logoPath ? ensureEncodedSrc(logoPath) : "";
      var detailUrl = "project-details.html?marca=" + encodeURIComponent(m.slug);
      var countLabel = formatCountLabel(imgCount, vidCount);

      var fallbackInner = "";
      if (logoSrc) {
        fallbackInner =
          '<img class="dc-cover-fallback__logo" src="' +
          escapeHtml(logoSrc) +
          '" alt="' +
          escapeHtml(m.nombre) +
          '" loading="lazy" decoding="async" onerror="window.dcHandleCoverLogoError(this)">' +
          '<span class="dc-cover-fallback__name is-logo-backup">' +
          escapeHtml(m.nombre) +
          "</span>";
      } else {
        fallbackInner =
          '<span class="dc-cover-fallback__name">' +
          escapeHtml(m.nombre) +
          "</span>";
      }

      var fallbackHtml =
        '<div class="dc-cover-fallback">' + fallbackInner + "</div>";

      var previewMissingClass = portadaSrc ? "" : " is-cover-missing";
      var mediaHtml = portadaSrc
        ? '<img class="dc-masonry-media-el" src="' +
          escapeHtml(portadaSrc) +
          '" alt="' +
          escapeHtml(m.nombre) +
          '" loading="lazy" decoding="async" onload="window.dcHandleCoverLoad(this)" onerror="window.dcHandleCoverError(this)">' +
          fallbackHtml
        : fallbackHtml;

      var promoExtraClass = i === 0 ? " masonry-promo" : "";

      cardsHtml +=
        '<!-- portfolio gallery single item -->' +
        '<div class="col-12 col-xl-6 mxd-project-item mxd-projects-masonry__item" data-brand-slug="' +
        escapeHtml(m.slug) +
        '">' +
        '<a class="mxd-project-item__media masonry-media" href="' +
        detailUrl +
        '">' +
        '<div class="mxd-project-item__preview masonry-preview dc-masonry-preview dc-card-glow' +
        previewMissingClass +
        '">' +
        mediaHtml +
        "</div>" +
        '<div class="mxd-project-item__tags">' +
        '<span class="tag tag-default tag-permanent">' +
        escapeHtml(countLabel) +
        "</span>" +
        "</div>" +
        "</a>" +
        '<div class="mxd-project-item__promo' +
        promoExtraClass +
        '">' +
        '<div class="mxd-project-item__name">' +
        '<a href="' +
        detailUrl +
        '"><span>' +
        escapeHtml(m.nombre) +
        "</span> — " +
        escapeHtml(countLabel) +
        "</a>" +
        "</div>" +
        "</div>" +
        "</div>";
    }

    masonryGallery.insertAdjacentHTML("beforeend", cardsHtml);

    // Verificar imágenes que ya terminaron antes de enlazar eventos (p. ej. caché)
    var masonryImgs = masonryGallery.querySelectorAll("img.dc-masonry-media-el");
    for (var mi = 0; mi < masonryImgs.length; mi++) {
      if (masonryImgs[mi].complete) {
        if (masonryImgs[mi].naturalWidth > 0) {
          window.dcHandleCoverLoad(masonryImgs[mi]);
        } else {
          window.dcHandleCoverError(masonryImgs[mi]);
        }
      }
    }

    refreshRayoLayouts();
    setTimeout(refreshRayoLayouts, 300);
    setTimeout(refreshRayoLayouts, 1000);
  }

  // ============================================================================
  // 2. PÁGINA DE DETALLE DE MARCA (project-details.html)
  // ============================================================================
  var detailsRoot = document.getElementById("dc-project-details-root");
  if (detailsRoot && marcas.length > 0) {
    var params = new URLSearchParams(window.location.search);
    var requestedSlug = params.get("marca");
    var currentIndex = 0;

    if (requestedSlug) {
      var reqNorm = normalizeText(requestedSlug);
      for (var j = 0; j < marcas.length; j++) {
        if (
          marcas[j].slug === requestedSlug ||
          normalizeText(marcas[j].carpeta) === reqNorm ||
          normalizeText(marcas[j].nombre) === reqNorm
        ) {
          currentIndex = j;
          break;
        }
      }
    }

    var marcaActual = marcas[currentIndex];
    var prevMarca = marcas[(currentIndex - 1 + marcas.length) % marcas.length];
    var nextMarca = marcas[(currentIndex + 1) % marcas.length];
    var maxInicial = config.maxPiezasPorMarca || 12;

    var imagenesMarca = marcaActual.imagenes || [];
    var videosMarca = marcaActual.videos || [];
    var countLabelMarca = formatCountLabel(imagenesMarca.length, videosMarca.length);

    document.title = marcaActual.nombre + " — Portafolio | Dynamic Creative";

    var titleEl = document.getElementById("dc-project-title");
    if (titleEl) titleEl.textContent = marcaActual.nombre;

    var folderEl = document.getElementById("dc-project-folder");
    if (folderEl) folderEl.textContent = marcaActual.carpeta;

    var countEl = document.getElementById("dc-project-count");
    if (countEl) {
      countEl.textContent = marcaActual.totalPiezas + (marcaActual.totalPiezas === 1 ? " pieza" : " piezas");
    }

    var formatsEl = document.getElementById("dc-project-formats");
    if (formatsEl) {
      formatsEl.textContent = countLabelMarca;
    }

    var tagsEl = document.getElementById("dc-project-tags");
    if (tagsEl) {
      var tagsMarkup =
        '<span class="tag tag-default tag-outline-medium">' +
        escapeHtml(marcaActual.nombre) +
        "</span>" +
        '<span class="tag tag-default tag-outline-medium">' +
        escapeHtml(countLabelMarca) +
        "</span>";
      tagsEl.innerHTML = tagsMarkup;
    }

    // Selector rápido de las marcas en el orden configurado
    var switcherEl = document.getElementById("dc-brand-switcher");
    if (switcherEl) {
      var pillsHtml = "";
      for (var k = 0; k < marcas.length; k++) {
        var mk = marcas[k];
        var activeClass = k === currentIndex ? " is-active" : "";
        pillsHtml +=
          '<a class="tag tag-default tag-outline-medium dc-brand-pill' +
          activeClass +
          '" href="project-details.html?marca=' +
          encodeURIComponent(mk.slug) +
          '">' +
          escapeHtml(mk.nombre) +
          ' <small class="dc-brand-pill__count">(' +
          mk.totalPiezas +
          ")</small></a>";
      }
      switcherEl.innerHTML = pillsHtml;
    }

    // Construcción de tarjetas de piezas usando la cuadrícula 5-7 / 7-5 de Rayo
    var colClasses = [
      "col-12 col-xl-5 mxd-project-cards__item mxd-grid-item dc-dyn-anim-up",
      "col-12 col-xl-7 mxd-project-cards__item mxd-grid-item dc-dyn-anim-up",
      "col-12 col-xl-7 mxd-project-cards__item mxd-grid-item dc-dyn-anim-up",
      "col-12 col-xl-5 mxd-project-cards__item mxd-grid-item dc-dyn-anim-up"
    ];

    function buildPieceCardHtml(pieza, idx, totalInGroup) {
      var colClass = colClasses[idx % colClasses.length];
      var numStr = (idx + 1 < 10 ? "0" : "") + (idx + 1);
      var totStr = (totalInGroup < 10 ? "0" : "") + totalInGroup;
      var safeSrc = ensureEncodedSrc(pieza.src);
      var captionText = marcaActual.nombre + " — " + pieza.archivo + " (" + numStr + "/" + totStr + ")";

      if (pieza.tipo === "video") {
        return (
          '<div class="' +
          colClass +
          '">' +
          '<a class="mxd-project-cards__inner bg-base-tint radius-m dc-project-card-inner dc-card-glow dc-popup-video-link" href="' +
          escapeHtml(safeSrc) +
          '" data-video-src="' +
          escapeHtml(safeSrc) +
          '" data-caption="' +
          escapeHtml(captionText) +
          '" title="Abrir video: ' +
          escapeHtml(pieza.archivo) +
          '">' +
          '<div class="dc-card-media-wrap">' +
          '<video class="dc-detail-media-el" src="' +
          escapeHtml(safeSrc) +
          '#t=0.1" preload="metadata" muted playsinline></video>' +
          '<span class="dc-card-action-badge dc-card-action-badge--video"><i class="ph-fill ph-play"></i> Abrir video</span>' +
          "</div>" +
          '<div class="dc-piece-caption">' +
          '<span class="dc-piece-caption__num">' +
          numStr +
          " / " +
          totStr +
          "</span>" +
          '<span class="dc-piece-caption__name">' +
          escapeHtml(pieza.archivo) +
          "</span>" +
          '<span class="dc-piece-caption__badge">' +
          escapeHtml(pieza.ext.toUpperCase().replace(".", "")) +
          "</span>" +
          "</div>" +
          "</a>" +
          "</div>"
        );
      } else {
        return (
          '<div class="' +
          colClass +
          '">' +
          '<a class="mxd-project-cards__inner bg-base-tint radius-m dc-project-card-inner dc-card-glow dc-popup-image-link" href="' +
          escapeHtml(safeSrc) +
          '" data-caption="' +
          escapeHtml(captionText) +
          '" title="' +
          escapeHtml(captionText) +
          '">' +
          '<div class="dc-card-media-wrap">' +
          '<img class="dc-detail-media-el" src="' +
          escapeHtml(safeSrc) +
          '" data-file-name="' +
          escapeHtml(marcaActual.carpeta + "/" + pieza.archivo) +
          '" alt="' +
          escapeHtml(captionText) +
          '" loading="lazy" decoding="async" onerror="window.dcHandleImgError(this)">' +
          '<span class="dc-card-action-badge"><i class="ph-bold ph-arrows-out-simple"></i> Ampliar</span>' +
          "</div>" +
          '<div class="dc-piece-caption">' +
          '<span class="dc-piece-caption__num">' +
          numStr +
          " / " +
          totStr +
          "</span>" +
          '<span class="dc-piece-caption__name">' +
          escapeHtml(pieza.archivo) +
          "</span>" +
          '<span class="dc-piece-caption__badge">' +
          escapeHtml(pieza.ext.toUpperCase().replace(".", "")) +
          "</span>" +
          "</div>" +
          "</a>" +
          "</div>"
        );
      }
    }

    // Pestañas "Imágenes (N)" y "Videos (N)"
    var tabsContainer = document.getElementById("dc-media-tabs");
    var panelImagenes = document.getElementById("dc-tab-panel-imagenes");
    var panelVideos = document.getElementById("dc-tab-panel-videos");
    var rowImagenes = document.getElementById("dc-project-cards-imagenes");
    var rowVideos = document.getElementById("dc-project-cards-videos");
    var moreWrapImagenes = document.getElementById("dc-more-imagenes-wrap");
    var moreWrapVideos = document.getElementById("dc-more-videos-wrap");

    var hasImages = imagenesMarca.length > 0;
    var hasVideos = videosMarca.length > 0;
    var activeTab = hasImages ? "imagenes" : "videos";

    function switchTab(tabName) {
      activeTab = tabName;
      if (tabsContainer) {
        var btns = tabsContainer.querySelectorAll(".dc-media-tab-btn");
        for (var b = 0; b < btns.length; b++) {
          btns[b].classList.toggle("is-active", btns[b].getAttribute("data-tab") === tabName);
          btns[b].setAttribute("aria-selected", btns[b].getAttribute("data-tab") === tabName ? "true" : "false");
        }
      }
      if (panelImagenes) {
        panelImagenes.style.display = tabName === "imagenes" ? "block" : "none";
      }
      if (panelVideos) {
        panelVideos.style.display = tabName === "videos" ? "block" : "none";
      }
      refreshRayoLayouts();
    }

    if (tabsContainer) {
      var tabsHtml = "";
      if (hasImages) {
        tabsHtml +=
          '<button type="button" role="tab" class="dc-filter-btn dc-media-tab-btn' +
          (activeTab === "imagenes" ? " is-active" : "") +
          '" data-tab="imagenes" aria-selected="' +
          (activeTab === "imagenes" ? "true" : "false") +
          '">' +
          '<i class="ph-bold ph-images"></i> Imágenes (' +
          imagenesMarca.length +
          ")</button>";
      }
      // Si una marca no tiene videos, NO mostrar la pestaña Videos
      if (hasVideos) {
        tabsHtml +=
          '<button type="button" role="tab" class="dc-filter-btn dc-media-tab-btn' +
          (activeTab === "videos" ? " is-active" : "") +
          '" data-tab="videos" aria-selected="' +
          (activeTab === "videos" ? "true" : "false") +
          '">' +
          '<i class="ph-bold ph-video-camera"></i> Videos (' +
          videosMarca.length +
          ")</button>";
      }
      tabsContainer.innerHTML = tabsHtml;

      var tabBtns = tabsContainer.querySelectorAll(".dc-media-tab-btn");
      for (var tb = 0; tb < tabBtns.length; tb++) {
        tabBtns[tb].addEventListener("click", function () {
          switchTab(this.getAttribute("data-tab"));
        });
      }
    }

    // Renderizar grupo Imágenes (primeras 12 + botón "Ver todas (N)")
    if (rowImagenes && hasImages) {
      var initialImgs = imagenesMarca.slice(0, maxInicial);
      var imgsHtml = "";
      for (var ii = 0; ii < initialImgs.length; ii++) {
        imgsHtml += buildPieceCardHtml(initialImgs[ii], ii, imagenesMarca.length);
      }
      rowImagenes.innerHTML = imgsHtml;

      if (moreWrapImagenes) {
        if (imagenesMarca.length > maxInicial) {
          moreWrapImagenes.innerHTML =
            '<button type="button" class="btn btn-anim btn-default btn-outline slide-right-up" id="dc-btn-more-imagenes">' +
            '<span class="btn-caption">Ver todas (' +
            imagenesMarca.length +
            ")</span>" +
            '<i class="ph-bold ph-plus"></i>' +
            "</button>";
          var btnMoreImg = document.getElementById("dc-btn-more-imagenes");
          if (btnMoreImg) {
            btnMoreImg.addEventListener("click", function () {
              var restHtml = "";
              for (var r = maxInicial; r < imagenesMarca.length; r++) {
                restHtml += buildPieceCardHtml(imagenesMarca[r], r, imagenesMarca.length);
              }
              rowImagenes.insertAdjacentHTML("beforeend", restHtml);
              moreWrapImagenes.innerHTML = "";
              initMagnificPopups();
              initDynamicGsapAnimations(rowImagenes);
              refreshRayoLayouts();
            });
          }
        } else {
          moreWrapImagenes.innerHTML = "";
        }
      }
    }

    // Renderizar grupo Videos (primeras 12 + botón "Ver todas (N)")
    if (rowVideos && hasVideos) {
      var initialVids = videosMarca.slice(0, maxInicial);
      var vidsHtml = "";
      for (var vi = 0; vi < initialVids.length; vi++) {
        vidsHtml += buildPieceCardHtml(initialVids[vi], vi, videosMarca.length);
      }
      rowVideos.innerHTML = vidsHtml;

      if (moreWrapVideos) {
        if (videosMarca.length > maxInicial) {
          moreWrapVideos.innerHTML =
            '<button type="button" class="btn btn-anim btn-default btn-outline slide-right-up" id="dc-btn-more-videos">' +
            '<span class="btn-caption">Ver todas (' +
            videosMarca.length +
            ")</span>" +
            '<i class="ph-bold ph-plus"></i>' +
            "</button>";
          var btnMoreVid = document.getElementById("dc-btn-more-videos");
          if (btnMoreVid) {
            btnMoreVid.addEventListener("click", function () {
              var restVidHtml = "";
              for (var rv = maxInicial; rv < videosMarca.length; rv++) {
                restVidHtml += buildPieceCardHtml(videosMarca[rv], rv, videosMarca.length);
              }
              rowVideos.insertAdjacentHTML("beforeend", restVidHtml);
              moreWrapVideos.innerHTML = "";
              initMagnificPopups();
              initDynamicGsapAnimations(rowVideos);
              refreshRayoLayouts();
            });
          }
        } else {
          moreWrapVideos.innerHTML = "";
        }
      }
    }

    switchTab(activeTab);
    initMagnificPopups();
    initDynamicGsapAnimations(detailsRoot);

    // Navegación Prev / Next de project-details.html
    var prevBtn = document.getElementById("dc-prev-btn");
    var prevLink = document.getElementById("dc-prev-link");
    var prevName = document.getElementById("dc-prev-name");
    if (prevBtn && prevLink && prevName) {
      var prevUrl = "project-details.html?marca=" + encodeURIComponent(prevMarca.slug);
      prevBtn.href = prevUrl;
      prevLink.href = prevUrl;
      prevName.textContent = prevMarca.nombre;
    }

    var nextBtn = document.getElementById("dc-next-btn");
    var nextLink = document.getElementById("dc-next-link");
    var nextName = document.getElementById("dc-next-name");
    if (nextBtn && nextLink && nextName) {
      var nextUrl = "project-details.html?marca=" + encodeURIComponent(nextMarca.slug);
      nextBtn.href = nextUrl;
      nextLink.href = nextUrl;
      nextName.textContent = nextMarca.nombre;
    }
  }
})();

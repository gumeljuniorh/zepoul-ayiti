(function () {
  function emit(name, params) {
    var payload = params || {};

    try {
      if (typeof window.gtag === "function") window.gtag("event", name, payload);
      if (window.zaraz && typeof window.zaraz.track === "function") {
        Promise.resolve(window.zaraz.track(name, payload)).catch(function () {});
      }
    } catch (error) {
      // Analytics must never interrupt navigation or a confirmed submission.
    }
  }

  window.trackEvent = emit;

  function ensureSkipLink() {
    if (document.querySelector(".skip-link")) return;

    var target = document.querySelector("main");
    if (!target) return;

    if (!target.id) {
      target.id = "contenu-principal";
    }

    var skipLink = document.createElement("a");
    skipLink.className = "skip-link";
    skipLink.href = "#" + target.id;
    skipLink.textContent = "Aller au contenu principal";
    document.body.insertBefore(skipLink, document.body.firstChild);
  }

  function bindMenu() {
    var items = [];
    var scrollLocked = false;
    var savedScrollY = 0;

    function updateMenuButton(item, isOpen) {
      item.btn.setAttribute("aria-expanded", isOpen ? "true" : "false");
      item.btn.setAttribute("aria-label", isOpen ? "Fermer le menu" : "Ouvrir le menu");
      var icon = item.btn.querySelector("[aria-hidden='true']");
      if (icon) icon.textContent = isOpen ? "×" : "☰";
    }

    function updatePageScroll() {
      var hasOpenMenu = items.some(function (item) {
        return item.menu.classList.contains("open");
      });
      if (hasOpenMenu && !scrollLocked) {
        savedScrollY = window.scrollY;
        document.body.style.top = -savedScrollY + "px";
      }
      document.documentElement.classList.toggle("mobile-menu-open", hasOpenMenu);
      document.body.classList.toggle("mobile-menu-open", hasOpenMenu);
      if (!hasOpenMenu && scrollLocked) {
        document.body.style.removeProperty("top");
        window.scrollTo({ top: savedScrollY, behavior: "instant" });
      }
      scrollLocked = hasOpenMenu;
    }

    function closeItem(item, restoreFocus) {
      item.menu.classList.remove("open");
      item.menu.setAttribute("aria-hidden", "true");
      item.menu.setAttribute("inert", "");
      updateMenuButton(item, false);
      updatePageScroll();
      if (restoreFocus && typeof item.btn.focus === "function") {
        item.btn.focus({ preventScroll: true });
      }
    }

    function closeAll(exceptMenu, restoreFocus) {
      items.forEach(function (item) {
        if (!exceptMenu || item.menu !== exceptMenu) {
          closeItem(item, restoreFocus);
        }
      });
    }

    document.querySelectorAll("[data-menu-target]").forEach(function (btn) {
      var targetId = btn.getAttribute("data-menu-target");
      var menu = targetId ? document.getElementById(targetId) : null;
      if (!menu) return;

      var item = { btn: btn, menu: menu };
      items.push(item);
      menu.setAttribute("inert", "");
      var headerSocials = document.querySelector(".site-header .social-icons");
      if (headerSocials && !menu.querySelector(".mobile-social")) {
        var socials = headerSocials.cloneNode(true);
        socials.className = "mobile-social";
        socials.setAttribute("aria-label", "Retrouvez Zepoul Ayiti sur les réseaux sociaux");
        menu.appendChild(socials);
      }

      btn.addEventListener("click", function (evt) {
        evt.preventDefault();
        var willOpen = !menu.classList.contains("open");
        closeAll(menu);

        if (willOpen) {
          menu.classList.add("open");
          menu.setAttribute("aria-hidden", "false");
          menu.removeAttribute("inert");
          updateMenuButton(item, true);
          updatePageScroll();
          var firstLink = menu.querySelector("a");
          if (firstLink && typeof firstLink.focus === "function") {
            firstLink.focus({ preventScroll: true });
          }
        } else {
          closeItem(item, true);
        }
      });

      menu.querySelectorAll("a").forEach(function (link) {
        link.addEventListener("click", function () {
          closeItem(item, false);
        });
      });
    });

    if (!items.length) return;

    var header = document.querySelector(".site-header");
    function syncHeader() {
      if (header) {
        document.documentElement.style.setProperty("--header-height", Math.ceil(header.getBoundingClientRect().height) + "px");
      }
      if (window.matchMedia("(min-width: 1241px)").matches) {
        var focusedInMenu = items.some(function (item) { return item.menu.contains(document.activeElement); });
        closeAll();
        if (focusedInMenu && header) header.querySelector("a").focus({ preventScroll: true });
      }
    }
    syncHeader();
    if (header && "ResizeObserver" in window) new ResizeObserver(syncHeader).observe(header);
    window.addEventListener("resize", syncHeader, { passive: true });

    document.addEventListener("click", function (evt) {
      items.forEach(function (item) {
        if (!item.menu.classList.contains("open")) return;
        if (item.menu.contains(evt.target) || item.btn.contains(evt.target)) return;
        closeItem(item, false);
      });
    });

    document.addEventListener("keydown", function (evt) {
      var openItem = items.find(function (item) {
        return item.menu.classList.contains("open");
      });
      if (!openItem) return;

      if (evt.key === "Escape") {
        closeItem(openItem, true);
        return;
      }

      if (evt.key === "Tab") {
        var focusable = [openItem.btn].concat(
          Array.prototype.slice.call(openItem.menu.querySelectorAll("a[href], button:not([disabled])"))
            .filter(function (element) { return element.getClientRects().length > 0; })
        );
        var first = focusable[0];
        var last = focusable[focusable.length - 1];
        if (evt.shiftKey && document.activeElement === first) {
          evt.preventDefault();
          last.focus();
        } else if (!evt.shiftKey && document.activeElement === last) {
          evt.preventDefault();
          first.focus();
        }
      }
    });
  }

  function bindTracking() {
    var page = document.body.getAttribute("data-page") || "unknown";

    document.querySelectorAll("a[href*='wa.me']").forEach(function (link) {
      link.addEventListener("click", function () {
        emit("whatsapp_click", { page: page });
      });
    });

    document.querySelectorAll("a[href^='tel:']").forEach(function (link) {
      link.addEventListener("click", function () {
        emit("phone_click", { page: page });
      });
    });

    document.querySelectorAll(".social-icons a, .mobile-social a, .footer-social a").forEach(function (link) {
      link.addEventListener("click", function () {
        emit("social_click", { page: page, target: link.href });
      });
    });

    document.querySelectorAll("a[href*='#commande']").forEach(function (link) {
      link.addEventListener("click", function () {
        emit("quote_cta_click", { page: page, target: link.href });
      });
    });
  }

  function bindImageFallbacks() {
    var images = document.querySelectorAll("img[data-fallback]");
    if (!images.length) return;

    images.forEach(function (img) {
      img.addEventListener("error", function () {
        var fallback = img.getAttribute("data-fallback");
        if (!fallback) return;
        if (img.src.indexOf(fallback) !== -1) return;
        img.src = fallback;
      });
    });
  }

  function bindFloatingContacts() {
    var buttons = Array.prototype.slice.call(document.querySelectorAll(".float-btn"));
    if (!buttons.length) return;

    var compactViewport = window.matchMedia("(max-width: 720px)");
    var zones = Array.prototype.slice.call(document.querySelectorAll(".hero, #commande, .site-footer"));
    if (!zones.length || !("IntersectionObserver" in window)) return;

    var visibleZones = new Set();

    function updateButtons() {
      var shouldSuppress = compactViewport.matches && visibleZones.size > 0;
      buttons.forEach(function (button) {
        button.classList.toggle("is-suppressed", shouldSuppress);
        button.setAttribute("aria-hidden", shouldSuppress ? "true" : "false");
        button.tabIndex = shouldSuppress ? -1 : 0;
      });
    }

    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          visibleZones.add(entry.target);
        } else {
          visibleZones.delete(entry.target);
        }
      });
      updateButtons();
    }, { threshold: 0.08 });

    zones.forEach(function (zone) {
      observer.observe(zone);
    });

    if (typeof compactViewport.addEventListener === "function") {
      compactViewport.addEventListener("change", updateButtons);
    } else if (typeof compactViewport.addListener === "function") {
      compactViewport.addListener(updateButtons);
    }
  }

  var turnstileLoadPromise = null;
  var quoteWidgetId = null;

  function isLocalPreview() {
    return window.location.protocol === "file:" || /^(localhost|127\.0\.0\.1|\[::1\])$/.test(window.location.hostname);
  }

  function loadTurnstileScript() {
    if (window.turnstile && typeof window.turnstile.render === "function") return Promise.resolve();
    if (turnstileLoadPromise) return turnstileLoadPromise;

    turnstileLoadPromise = new Promise(function (resolve, reject) {
      var timeout = window.setTimeout(function () {
        reject(new Error("verification_timeout"));
      }, 15000);
      function loaded() { window.clearTimeout(timeout); resolve(); }
      function failed() { window.clearTimeout(timeout); reject(new Error("verification_unavailable")); }
      var existingScript = document.querySelector("script[data-turnstile-loader]");
      if (existingScript) {
        existingScript.addEventListener("load", loaded, { once: true });
        existingScript.addEventListener("error", failed, { once: true });
        return;
      }

      var script = document.createElement("script");
      script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
      script.async = true;
      script.defer = true;
      script.setAttribute("data-turnstile-loader", "true");
      script.addEventListener("load", loaded, { once: true });
      script.addEventListener("error", failed, { once: true });
      document.head.appendChild(script);
    });

    return turnstileLoadPromise;
  }

  function bindTurnstileLoader() {
    var verification = document.querySelector(".turnstile-verification");
    var form = document.getElementById("quote-form");
    if (!verification || !form) return;
    var note = verification.querySelector("p");
    if (isLocalPreview()) {
      if (note) note.textContent = "Aperçu local : l’envoi sécurisé sera disponible sur zepoulayiti.com.";
      return;
    }

    var retry = document.createElement("button");
    retry.type = "button";
    retry.className = "btn btn-secondary verification-retry";
    retry.textContent = "Recharger la vérification";
    retry.hidden = true;
    verification.appendChild(retry);
    retry.addEventListener("click", requestTurnstile);

    var requested = false;
    var container = document.getElementById("quote-turnstile") || verification.querySelector(".cf-turnstile");
    if (!container) {
      if (note) note.textContent = "Vérification indisponible (conteneur absent). Actualisez cette page.";
      return;
    }
    container.setAttribute("data-action", "quote");
    container.setAttribute("data-appearance", "always");

    function showFailure(code) {
      var diagnostic = String(code || "chargement").replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 40);
      if (note) note.textContent = "La vérification de sécurité est indisponible (" + diagnostic + "). Rechargez-la pour continuer.";
      retry.hidden = false;
    }

    function requestTurnstile() {
      if (requested) return;
      requested = true;
      retry.hidden = true;
      if (note) note.textContent = "Chargement de la vérification de sécurité...";
      loadTurnstileScript().then(function () {
        if (!window.turnstile || typeof window.turnstile.render !== "function") throw new Error("verification_unavailable");
        if (quoteWidgetId !== null) {
          window.turnstile.reset(quoteWidgetId);
          return;
        }
        return new Promise(function (resolve, reject) {
          function renderWidget() {
            try {
              quoteWidgetId = window.turnstile.render(container, {
          sitekey: container.getAttribute("data-sitekey"),
          action: "quote",
          appearance: "always",
          size: "flexible",
          theme: "auto",
          language: "fr",
          callback: function () {
            retry.hidden = true;
            if (note) note.textContent = "Vérification de sécurité réussie.";
          },
          "error-callback": function (code) {
            requested = false;
            showFailure(code);
          },
          "expired-callback": function () {
            requested = false;
            if (note) note.textContent = "La vérification a expiré. Rechargez-la.";
            retry.hidden = false;
          },
          "timeout-callback": function () {
            requested = false;
            showFailure("timeout");
          },
          "unsupported-callback": function () {
            requested = false;
            showFailure("navigateur_non_compatible");
          }
              });
              resolve();
            } catch (error) { reject(error); }
          }
          if (typeof window.turnstile.ready === "function") window.turnstile.ready(renderWidget);
          else renderWidget();
        });
      }).catch(function (error) {
        requested = false;
        turnstileLoadPromise = null;
        if (!window.turnstile) {
          var failedScript = document.querySelector("script[data-turnstile-loader]");
          if (failedScript) failedScript.remove();
        }
        showFailure(error && error.message ? "initialisation" : "chargement");
      });
    }
    requestTurnstile();
  }

  function bindQuoteForm() {
    var form = document.getElementById("quote-form");
    if (!form) return;

    var QUOTE_ENDPOINT = "/api/quote";
    var isSubmitting = false;
    var confirmed = false;
    var fallback = document.getElementById("quote-whatsapp-fallback");
    var fallbackPayload = null;
    var formReadyAt = Date.now();
    var honeyInput = form.querySelector("input[name='_honey']");
    var submissionId = window.crypto && typeof window.crypto.randomUUID === "function"
      ? window.crypto.randomUUID()
      : Date.now().toString(36) + "-" + Math.random().toString(36).slice(2);

    function setFormStatus(message, success) {
      var statusEl = document.getElementById("form-status");
      if (!statusEl) return;
      statusEl.textContent = message;
      statusEl.setAttribute("data-state", success ? "success" : "error");
    }

    function resetTurnstile() {
      if (window.turnstile && typeof window.turnstile.reset === "function") {
        try {
          window.turnstile.reset(quoteWidgetId === null ? undefined : quoteWidgetId);
        } catch (error) {
          // A fresh challenge will be rendered on the next attempt.
        }
      }
    }

    var frequencyField = document.getElementById("frequency");
    var volumeLabel = document.getElementById("volume-label");
    var volumeHint = document.getElementById("volume-hint");
    var prepareWhatsApp = document.getElementById("quote-whatsapp-prepare");
    var previewWhatsApp = document.getElementById("quote-whatsapp-preview");
    var messageWhatsApp = document.getElementById("quote-whatsapp-message");
    var openWhatsApp = document.getElementById("quote-whatsapp-open");

    function volumeDescription(frequency) {
      if (frequency === "Approvisionnement hebdomadaire") return "Combien de cartons par semaine ? *";
      if (frequency === "Approvisionnement régulier") return "Combien de cartons par livraison ? *";
      return "Combien de cartons ? *";
    }

    function updateFrequency() {
      if (volumeLabel) volumeLabel.textContent = volumeDescription(frequencyField.value);
      if (volumeHint) volumeHint.textContent = frequencyField.value === "Approvisionnement régulier"
        ? "Indiquez le nombre de cartons pour chaque livraison."
        : "Une estimation suffit.";
    }
    frequencyField.addEventListener("change", updateFrequency);
    updateFrequency();

    // The current /api/quote API accepts the legacy field names. Additional form
    // preferences are included within the existing details field so older workers
    // can receive them without a schema change. Verify the worker separately.
    function optionalField(id) {
      var field = document.getElementById(id);
      return field && typeof field.value === "string" ? field.value.trim() : "";
    }

    function checkedChoice(name) {
      if (typeof document.querySelector !== "function") return "";
      var input = document.querySelector('input[name="' + name + '"]:checked');
      return input && typeof input.value === "string" ? input.value.trim() : "";
    }


    function isValidHaitiDate(value) {
      if (!value) return true;
      var match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value);
      if (!match) return false;
      var day = Number(match[1]);
      var month = Number(match[2]);
      var year = Number(match[3]);
      var date = new Date(year, month - 1, day);
      if (date.getFullYear() !== year ||
          date.getMonth() !== month - 1 ||
          date.getDate() !== day) return false;
      var today = new Date();
      var selected = year * 10000 + month * 100 + day;
      var current = today.getFullYear() * 10000 +
        (today.getMonth() + 1) * 100 + today.getDate();
      return selected >= current;
    }

    function fullDetails(details) {
      var extra = [];
      var type = checkedChoice("client_type");
      var company = optionalField("company-name");
      var reception = checkedChoice("reception_mode");
      var wantedDate = optionalField("delivery-date");
      var deliveryAddress = optionalField("delivery-address");
      if (type) extra.push("Type de client : " + type);
      if (company) extra.push("Entreprise : " + company);
      if (reception) extra.push("Mode de réception : " + reception);
      if (wantedDate) extra.push("Date souhaitée : " + wantedDate);
      if (reception === "Livraison souhaitée" && deliveryAddress) extra.push("Adresse de livraison : " + deliveryAddress);
      if (!extra.length) return details;
      return (extra.join("\n") + (details ? "\nPrécisions : " + details : "")).slice(0, 1600);
    }

    function bindQuoteRecap() {
      var recap = document.getElementById("quote-summary");
      if (!recap) return;
      var deliveryGroup = document.getElementById("delivery-address-group");
      function write(id, value) {
        var node = document.getElementById(id);
        if (node) node.textContent = value;
      }
      function refresh() {
        var cartons = Number(optionalField("vol"));
        var displayVolume = Number.isSafeInteger(cartons) && cartons > 0
          ? cartons.toLocaleString("fr-FR") + " carton" + (cartons > 1 ? "s" : "") + " (" + (cartons * 30).toLocaleString("fr-FR") + " œufs)"
          : "À préciser";
        var reception = checkedChoice("reception_mode") || "À préciser";
        write("quote-summary-client", checkedChoice("client_type") || "À préciser");
        write("quote-summary-volume", displayVolume);
        write("quote-summary-frequency", optionalField("frequency") || "À préciser");
        write("quote-summary-reception", reception);
        write("quote-summary-zone", optionalField("zone") || "À préciser");
        write("quote-summary-date", optionalField("delivery-date") || "À convenir");
        if (deliveryGroup) deliveryGroup.hidden = reception !== "Livraison souhaitée";
      }
      form.addEventListener("input", refresh);
      form.addEventListener("change", refresh);
      refresh();
      return refresh;
    }

    var updateRecap = bindQuoteRecap();

    function buildWhatsAppMessage(institution, volume, zone, frequency, email, phone, details) {
      var messageLines = [
        "Bonjour Zepoul Ayiti,",
        "",
        "Nom : " + institution,
        "Cartons de 30 œufs : " + volume,
        "Ville ou commune : " + zone,
        "Fréquence : " + (frequency === "Demande ponctuelle" ? "Une seule fois" : frequency === "Approvisionnement hebdomadaire" ? "Chaque semaine" : frequency === "Approvisionnement régulier" ? "Régulièrement" : frequency),
        "E-mail : " + email,
        "WhatsApp : " + phone,
        details ? "Message : " + details : "",
        "",
        "Merci."
      ].filter(Boolean);

      return messageLines.join("\n");
    }

    function openWhatsAppFallback() {
      window.location.href = "https://wa.me/50944975668?text=" + encodeURIComponent(buildWhatsAppMessage.apply(null, arguments));
    }

    if (prepareWhatsApp && previewWhatsApp && messageWhatsApp && openWhatsApp) {
      prepareWhatsApp.addEventListener("click", function () {
        if (isSubmitting || confirmed) return;
        var values = ["inst", "vol", "zone", "frequency", "email", "phone", "details"].map(function (id) {
          return document.getElementById(id).value.trim() || (id === "details" ? "" : "À préciser");
        });
        values[6] = fullDetails(values[6]);
        messageWhatsApp.value = buildWhatsAppMessage.apply(null, values);
        previewWhatsApp.hidden = false;
        prepareWhatsApp.setAttribute("aria-expanded", "true");
        messageWhatsApp.focus();
      });
      openWhatsApp.addEventListener("click", function () {
        if (isSubmitting || confirmed || !messageWhatsApp.value.trim()) return;
        if (isLocalPreview()) {
          setFormStatus("Aperçu local : le message peut être préparé, mais aucune demande n’est transmise.", false);
          return;
        }
        window.location.href = "https://wa.me/50944975668?text=" + encodeURIComponent(messageWhatsApp.value.trim());
      });
    }

    if (fallback) fallback.addEventListener("click", function () {
      if (!fallbackPayload) return;
      emit("quote_form_fallback_whatsapp", { channel: "whatsapp" });
      openWhatsAppFallback.apply(null, fallbackPayload);
    });

    form.addEventListener("submit", function (event) {
      event.preventDefault();
      if (isSubmitting || confirmed) return;
      if (fallback) fallback.hidden = true;

      if (isLocalPreview()) {
        setFormStatus("Cet aperçu ne transmet pas de demandes. Ouvrez zepoulayiti.com pour utiliser le formulaire sécurisé.", false);
        return;
      }

      if (honeyInput && honeyInput.value.trim()) {
        setFormStatus("La demande n’a pas pu être transmise. Veuillez réessayer.", false);
        return;
      }

      if (Date.now() - formReadyAt < 1500) {
        setFormStatus("Veuillez patienter un instant avant de transmettre la demande.", false);
        return;
      }

      var submitBtn = form.querySelector("button[type='submit']");
      var originalSubmitText = submitBtn ? submitBtn.textContent.trim() : "";
      var institution = document.getElementById("inst").value.trim();
      var volume = document.getElementById("vol").value.trim();
      var zone = document.getElementById("zone").value.trim();
      var frequency = document.getElementById("frequency").value.trim();
      var email = document.getElementById("email").value.trim();
      var phone = document.getElementById("phone").value.trim();
      var details = fullDetails(document.getElementById("details").value.trim());
      var turnstileInput = form.querySelector("input[name='cf-turnstile-response']");
      var turnstileToken = turnstileInput ? turnstileInput.value.trim() : "";

      if (!form.checkValidity()) {
        form.reportValidity();
        setFormStatus("Veuillez vérifier les renseignements obligatoires avant de transmettre la demande.", false);
        return;
      }

      if (!isValidHaitiDate(optionalField("delivery-date"))) {
        document.getElementById("delivery-date").focus();
        setFormStatus("Date invalide. Utilisez JJ/MM/AAAA, avec une date non passée.", false);
        return;
      }

      if (!turnstileToken) {
        setFormStatus("Veuillez compléter la vérification de sécurité avant de transmettre la demande.", false);
        var challenge = document.querySelector && document.querySelector(".turnstile-verification");
        if (challenge && typeof challenge.scrollIntoView === "function") challenge.scrollIntoView({block:"center",behavior:"smooth"});
        return;
      }

      if (window.navigator.onLine === false) {
        setFormStatus("Vous êtes hors connexion. Vos renseignements restent dans le formulaire ; reconnectez-vous avant de réessayer.", false);
        return;
      }

      var payload = {
        institution: institution,
        volume: volume,
        zone: zone,
        frequency: frequency,
        email: email,
        phone: phone,
        whatsapp: phone,
        details: details,
        _honey: honeyInput ? honeyInput.value.trim() : "",
        submissionId: submissionId,
        "cf-turnstile-response": turnstileToken
      };
      // Retain the legacy weekly field only for genuinely weekly requests.
      if (frequency === "Approvisionnement hebdomadaire") payload.volume_hebdomadaire_cartons = volume;

      setFormStatus("Envoi en cours...", true);
      isSubmitting = true;
      form.classList.add("is-submitting");
      form.setAttribute("aria-busy", "true");
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.setAttribute("aria-busy", "true");
        submitBtn.textContent = "Transmission en cours...";
      }

      var controller = typeof AbortController === "function" ? new AbortController() : null;
      var timeoutId = window.setTimeout(function () {
        if (controller) controller.abort();
      }, 15000);

      fetch(QUOTE_ENDPOINT, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Accept": "application/json"
        },
        body: JSON.stringify(payload),
        signal: controller ? controller.signal : undefined
      })
        .then(function (response) {
          return response.json().catch(function () {
            return {};
          }).then(function (data) {
            if (!response.ok || !data || data.success !== true) {
              var code = data && data.error || "unconfirmed_response";
              var requestError = new Error(code);
              requestError.status = response.status;
              requestError.code = code;
              throw requestError;
            }
            return data;
          });
        })
        .then(function () {
          confirmed = true;
          emit("quote_form_submit", { channel: "server_form" });
          setFormStatus("Demande envoyée avec succès. Redirection en cours...", true);
          form.reset();
          updateFrequency();
          if (updateRecap) updateRecap();
          window.setTimeout(function () {
            window.location.href = "/merci/?source=quote";
          }, 500);
        })
        .catch(function (error) {
          resetTurnstile();

          if (error && (error.status === 400 || error.code === "invalid_fields")) {
            setFormStatus("Certains renseignements ne sont pas valides. Veuillez les vérifier avant de réessayer.", false);
            return;
          }

          if (error && (error.status === 403 || error.code === "turnstile_failed")) {
            setFormStatus("La vérification de sécurité a expiré. Veuillez la compléter de nouveau.", false);
            return;
          }

          if (error && error.status === 429) {
            setFormStatus("Trop de tentatives ont été effectuées. Veuillez patienter quelques minutes avant de réessayer.", false);
            return;
          }

          setFormStatus("Nous ne pouvons pas confirmer la réception de votre demande. Vos renseignements sont conservés dans ce formulaire. Réessayez ou contactez-nous sur WhatsApp pour vérifier sa réception.", false);
          fallbackPayload = [institution, volume, zone, frequency, email, phone, details];
          if (fallback) fallback.hidden = false;
        })
        .finally(function () {
          window.clearTimeout(timeoutId);
          if (confirmed) return;
          isSubmitting = false;
          form.classList.remove("is-submitting");
          form.removeAttribute("aria-busy");
          if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.removeAttribute("aria-busy");
            submitBtn.textContent = originalSubmitText;
          }
        });
    });
  }

  function bindInventoryPanel() {
    var panel = document.querySelector("[data-inventory-panel]");
    if (!panel || isLocalPreview() || panel.getAttribute("data-commercialisation") === "preparation") return;

    var controller = typeof AbortController === "function" ? new AbortController() : null;
    var timeoutId = window.setTimeout(function () {
      if (controller) controller.abort();
    }, 6000);

    fetch("/api/inventory", {
      headers: { "Accept": "application/json" },
      cache: "no-store",
      signal: controller ? controller.signal : undefined
    })
      .then(function (response) {
        if (!response.ok) throw new Error("inventory_unavailable");
        return response.json();
      })
      .then(function (data) {
        if (!data || typeof data !== "object" || Array.isArray(data)) return;
        var rawCartons = data.cartons;
        var validQuantity = typeof rawCartons === "number" ||
          (typeof rawCartons === "string" && /^\d+$/.test(rawCartons.trim()));
        var cartons = Number(rawCartons);
        var updatedAt = new Date(data.updatedAt);
        var age = Date.now() - updatedAt.getTime();
        var maxAge = 72 * 60 * 60 * 1000;

        if (
          data.published !== true ||
          !validQuantity ||
          !Number.isSafeInteger(cartons) ||
          typeof data.updatedAt !== "string" ||
          !data.updatedAt.trim() ||
          cartons < 0 ||
          Number.isNaN(updatedAt.getTime()) ||
          age < -5 * 60 * 1000 ||
          age > maxAge
        ) {
          return;
        }

        var quantity = panel.querySelector("[data-inventory-cartons]");
        var status = panel.querySelector("[data-inventory-status]");
        var message = panel.querySelector("[data-inventory-message]");
        var updated = panel.querySelector("[data-inventory-updated]");
        // Ne jamais dévoiler un panneau dont la quantité ou la date est absente.
        if (!quantity || !updated || !status || !message) return;
        var statusText = cartons === 0 ? "Indisponible" :
          (typeof data.status === "string" && data.status.trim() ? data.status.trim() : "Disponible");

        if (quantity) quantity.textContent = new Intl.NumberFormat("fr-HT").format(cartons);
        if (status) {
          status.textContent = statusText;
          status.setAttribute("data-status", statusText);
        }
        if (message) {
          message.textContent = typeof data.message === "string" && data.message.trim()
            ? data.message.trim() : "Quantité publiée par notre équipe commerciale.";
        }
        if (updated) {
          updated.dateTime = updatedAt.toISOString();
          updated.textContent = new Intl.DateTimeFormat("fr-HT", {
            day: "2-digit",
            month: "long",
            year: "numeric",
            hour: "2-digit",
            minute: "2-digit"
          }).format(updatedAt);
        }

        panel.hidden = false;
        emit("inventory_view", { status: statusText, cartons: cartons });
      })
      .catch(function () {
        // Aucune valeur de remplacement n’est affichée lorsque la source n’est pas fiable.
      })
      .finally(function () {
        window.clearTimeout(timeoutId);
      });
  }

  function bindBrandVideo() {
    var brandVideo = document.getElementById("brand-video");
    if (!brandVideo) return;
    var loaded = false;
    var reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    var saveData = window.navigator.connection && window.navigator.connection.saveData;
    if (reducedMotion.matches || saveData) brandVideo.autoplay = false;

    brandVideo.muted = true;
    brandVideo.volume = 0;

    function loadVideo() {
      if (loaded) return;
      loaded = true;

      brandVideo.querySelectorAll("source[data-src]").forEach(function (source) {
        source.src = source.getAttribute("data-src");
        source.removeAttribute("data-src");
      });

      brandVideo.load();
      if (brandVideo.autoplay) {
        var playPromise = brandVideo.play();
        if (playPromise && typeof playPromise.catch === "function") {
          playPromise.catch(function () {
            // Mobile browsers may wait for user interaction.
          });
        }
      }
    }

    brandVideo.addEventListener("volumechange", function () {
      if (!brandVideo.muted || brandVideo.volume !== 0) {
        brandVideo.muted = true;
        brandVideo.volume = 0;
      }
    });

    var trackedPlay = false;
    brandVideo.addEventListener("play", function () {
      if (trackedPlay) return;
      trackedPlay = true;
      emit("brand_video_play", { page: "index", placement: "presentation_section" });
    });

    brandVideo.addEventListener("pointerdown", loadVideo, { once: true });
    brandVideo.addEventListener("focus", loadVideo, { once: true });

    // Keep manual playback available without background downloads in data-saving mode.
    if (reducedMotion.matches || saveData) return;

    if ("IntersectionObserver" in window) {
      var observer = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          loadVideo();
          observer.disconnect();
        });
      }, { rootMargin: "300px 0px" });

      observer.observe(brandVideo);
    } else {
      window.setTimeout(loadVideo, 2000);
    }
  }

  function bindLightboxes() {
    var activeLightbox = null;
    var inertSiblings = [];

    function getFocusableElements(lightbox) {
      return Array.prototype.slice.call(lightbox.querySelectorAll(
        "a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex='-1'])"
      )).filter(function (element) {
        return !element.classList.contains("lightbox-backdrop") &&
          element.getAttribute("aria-hidden") !== "true" &&
          element.offsetParent !== null;
      });
    }

    function isolateLightbox(lightbox) {
      inertSiblings = [];
      Array.prototype.forEach.call(document.body.children, function (element) {
        if (element === lightbox) return;
        inertSiblings.push({
          element: element,
          wasInert: element.hasAttribute("inert")
        });
        element.setAttribute("inert", "");
      });
      document.documentElement.classList.add("lightbox-open");
      document.body.classList.add("lightbox-open");
    }

    function restorePageInteraction() {
      inertSiblings.forEach(function (item) {
        if (!item.wasInert) {
          item.element.removeAttribute("inert");
        }
      });
      inertSiblings = [];
      document.documentElement.classList.remove("lightbox-open");
      document.body.classList.remove("lightbox-open");
    }

    function openLightbox(lightbox, trigger) {
      if (!lightbox) return;
      if (activeLightbox && activeLightbox !== lightbox) {
        closeLightbox(activeLightbox, false);
      }
      lightbox.querySelectorAll("source[data-srcset]").forEach(function (source) {
        source.srcset = source.getAttribute("data-srcset");
        source.removeAttribute("data-srcset");
      });
      lightbox.querySelectorAll("img[data-src]").forEach(function (img) {
        img.src = img.getAttribute("data-src");
        img.removeAttribute("data-src");
      });
      lightbox.__lastTrigger = trigger || null;
      lightbox.classList.add("open");
      lightbox.setAttribute("aria-hidden", "false");
      activeLightbox = lightbox;
      isolateLightbox(lightbox);

      var closeButton = lightbox.querySelector(".lightbox-close");
      if (closeButton && typeof closeButton.focus === "function") {
        closeButton.focus({ preventScroll: true });
      }
    }

    function closeLightbox(lightbox, restoreFocus) {
      if (!lightbox) return;
      lightbox.classList.remove("open");
      lightbox.setAttribute("aria-hidden", "true");
      activeLightbox = null;
      restorePageInteraction();

      if (restoreFocus !== false && lightbox.__lastTrigger && typeof lightbox.__lastTrigger.focus === "function") {
        lightbox.__lastTrigger.focus({ preventScroll: true });
      }
    }

    document.querySelectorAll("[data-lightbox-open]").forEach(function (trigger) {
      trigger.addEventListener("click", function () {
        var targetId = trigger.getAttribute("data-lightbox-open");
        var lightbox = targetId ? document.getElementById(targetId) : null;
        openLightbox(lightbox, trigger);
      });
    });

    document.querySelectorAll("[data-lightbox-close]").forEach(function (closeButton) {
      closeButton.addEventListener("click", function () {
        closeLightbox(closeButton.closest(".lightbox"));
      });
    });

    document.addEventListener("keydown", function (evt) {
      if (evt.key === "Escape" && activeLightbox) {
        closeLightbox(activeLightbox);
        return;
      }

      if (evt.key === "Tab" && activeLightbox) {
        var focusable = getFocusableElements(activeLightbox);
        if (!focusable.length) {
          evt.preventDefault();
          return;
        }

        var first = focusable[0];
        var last = focusable[focusable.length - 1];
        if (evt.shiftKey && document.activeElement === first) {
          evt.preventDefault();
          last.focus();
        } else if (!evt.shiftKey && document.activeElement === last) {
          evt.preventDefault();
          first.focus();
        }
      }
    });
  }

  function trackThankYou() {
    if (document.body.getAttribute("data-page") !== "merci") return;
    var params = new URLSearchParams(window.location.search);
    var source = params.get("source") || "direct";
    emit("thank_you_view", { page: "merci", source: source });
  }

  document.addEventListener("DOMContentLoaded", function () {
    ensureSkipLink();
    bindMenu();
    bindTracking();
    bindImageFallbacks();
    bindFloatingContacts();
    bindTurnstileLoader();
    bindQuoteForm();
    bindInventoryPanel();
    bindBrandVideo();
    bindLightboxes();
    trackThankYou();
  });
})();

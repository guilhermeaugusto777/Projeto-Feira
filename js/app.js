(function (window, document) {
  'use strict';

  const catalog = window.BananaGuedesCatalog;
  const cepApi = window.BananaGuedesCep;
  const cartApi = window.BananaGuedesCart;

  if (!catalog || !cepApi || !cartApi) {
    return;
  }

  const STORE_CONFIG = catalog.STORE_CONFIG;
  const VARIETIES = catalog.VARIETIES;
  const RIPENESS_OPTIONS = catalog.RIPENESS_OPTIONS;

  function getSafeStorage() {
    try {
      return window.localStorage;
    } catch (_err) {
      return null;
    }
  }

  function formatAddressLine(location, includeNumber) {
    if (!location) {
      return '';
    }
    const parts = [];
    if (location.logradouro) {
      let street = location.logradouro;
      if (includeNumber && location.numero) {
        street += ', nº ' + location.numero;
      }
      if (includeNumber && location.complemento) {
        street += ' (' + location.complemento + ')';
      }
      parts.push(street);
    } else if (includeNumber && location.numero) {
      let numPart = 'Nº ' + location.numero;
      if (location.complemento) {
        numPart += ' (' + location.complemento + ')';
      }
      parts.push(numPart);
    }

    if (location.bairro) {
      parts.push(location.bairro);
    }
    const cityState = [location.localidade, location.uf].filter(Boolean).join(' - ');
    if (cityState) {
      parts.push(cityState);
    }
    return parts.join(' • ');
  }

  function formatCompactLocation(location) {
    if (!cepApi.isCepValidated(location)) {
      return 'Informar CEP';
    }
    if (!cepApi.isLocationReady(location)) {
      return 'Falta nº (' + location.cep + ')';
    }
    const cityState = [location.localidade, location.uf].filter(Boolean).join('/');
    if (location.bairro && cityState) {
      return location.bairro + ', nº ' + location.numero;
    }
    if (cityState) {
      return cityState + ' • nº ' + location.numero;
    }
    return 'CEP ' + location.cep + ' • nº ' + location.numero;
  }

  function initApp() {
    const productsGrid = document.getElementById('products-grid');
    const navCepBtn = document.getElementById('nav-cep-btn');
    const navCepLabel = document.getElementById('nav-cep-label');
    const whatsappBtn = document.getElementById('whatsapp-contact');
    const cartToggleBtn = document.getElementById('cart-toggle');
    const cartCountBadge = document.getElementById('count');

    const cepSection = document.getElementById('cep-section');
    const cepForm = document.getElementById('cep-form');
    const cepInput = document.getElementById('cep-input');
    const cepSubmitBtn = document.getElementById('cep-submit-btn');
    const cepFeedback = document.getElementById('cep-feedback');

    const cepManualForm = document.getElementById('cep-manual-form');
    const manualCep = document.getElementById('manual-cep');
    const manualLogradouro = document.getElementById('manual-logradouro');
    const manualNumero = document.getElementById('manual-numero');
    const manualComplemento = document.getElementById('manual-complemento');
    const manualBairro = document.getElementById('manual-bairro');
    const manualLocalidade = document.getElementById('manual-localidade');
    const manualUf = document.getElementById('manual-uf');
    const cepManualFeedback = document.getElementById('cep-manual-feedback');
    const cepManualCancelBtn = document.getElementById('cep-manual-cancel-btn');

    const cepResultCard = document.getElementById('cep-result-card');
    const cepSummaryCep = document.getElementById('cep-summary-cep');
    const cepSummaryAddress = document.getElementById('cep-summary-address');
    const cepEditToggleBtn = document.getElementById('cep-edit-toggle-btn');
    const cepChangeBtn = document.getElementById('cep-change-btn');

    const cepNumberBox = document.getElementById('cep-number-box');
    const cepNumeroInput = document.getElementById('cep-numero-input');
    const cepComplementoInput = document.getElementById('cep-complemento-input');
    const cepNumeroStatus = document.getElementById('cep-numero-status');

    const cepEditForm = document.getElementById('cep-edit-form');
    const editLogradouro = document.getElementById('edit-logradouro');
    const editBairro = document.getElementById('edit-bairro');
    const editLocalidade = document.getElementById('edit-localidade');
    const editUf = document.getElementById('edit-uf');
    const cepEditCancelBtn = document.getElementById('cep-edit-cancel-btn');

    const drawer = document.getElementById('drawer');
    const drawerBackdrop = document.getElementById('drawer-backdrop');
    const drawerCloseBtn = document.getElementById('drawer-close');
    const itemsContainer = document.getElementById('items');
    const clearCartBtn = document.getElementById('clear-cart-btn');
    const totalEl = document.getElementById('total');
    const drawerCepContainer = document.getElementById('drawer-cep-status');
    const checkoutHintEl = document.getElementById('checkout-hint');
    const checkoutBtn = document.getElementById('checkout-btn');
    const toastEl = document.getElementById('toast');

    if (!productsGrid || !drawer || !itemsContainer || !totalEl || !checkoutBtn) {
      return;
    }

    const storage = getSafeStorage();
    const cartStore = cartApi.createCartStore({
      catalog: catalog,
      storage: storage,
      storageKey: STORE_CONFIG.cartStorageKey,
    });
    const locationStore = cepApi.createLocationStore({
      storage: storage,
      storageKey: STORE_CONFIG.locationStorageKey,
    });

    const cardState = new Map();
    const cardElements = new Map();

    let toastTimer = null;
    let lastFocusedElement = null;
    let isLookingUpCep = false;
    let activeRequestSeq = 0;
    let isEditAddressOpen = false;
    let isChangingCep = false;
    let isManualMode = false;

    function showToast(message) {
      if (!toastEl) {
        return;
      }
      toastEl.textContent = message;
      toastEl.classList.add('is-visible');
      if (toastTimer) {
        window.clearTimeout(toastTimer);
      }
      toastTimer = window.setTimeout(function () {
        toastEl.classList.remove('is-visible');
      }, 2800);
    }

    function setCepFeedback(targetEl, type, message) {
      if (!targetEl) {
        return;
      }
      targetEl.className = 'cep-feedback';
      if (!message) {
        targetEl.textContent = '';
        targetEl.hidden = true;
        return;
      }
      targetEl.hidden = false;
      if (type) {
        targetEl.classList.add('is-' + type);
      }
      targetEl.textContent = message;
    }

    function scrollToCepSection(focusEl) {
      if (cepSection) {
        cepSection.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      if (focusEl && typeof focusEl.focus === 'function') {
        window.setTimeout(function () {
          focusEl.focus();
        }, 240);
      }
    }

    function updateCardView(varietyId) {
      const state = cardState.get(varietyId);
      const refs = cardElements.get(varietyId);
      const variety = catalog.getVarietyById(varietyId);
      if (!state || !refs || !variety) {
        return;
      }

      const selectedSize =
        catalog.getSizeById(variety.id, state.sizeId) || variety.sizes[0];
      const selectedRipeness =
        catalog.getRipenessById(state.ripenessId) || RIPENESS_OPTIONS[0];

      refs.priceEl.textContent = cartApi.formatMoney(selectedSize.priceCents);

      if (refs.sizeButtons.length > 0) {
        refs.sizeButtons.forEach(function (btn) {
          const isSelected = btn.dataset.sizeId === selectedSize.id;
          btn.classList.toggle('is-selected', isSelected);
          btn.setAttribute('aria-pressed', String(isSelected));
        });
      }

      refs.ripenessButtons.forEach(function (btn) {
        const isSelected = btn.dataset.ripenessId === selectedRipeness.id;
        btn.classList.toggle('is-selected', isSelected);
        btn.setAttribute('aria-pressed', String(isSelected));
      });

      refs.ripenessDescEl.textContent = selectedRipeness.description;

      if (refs.qtyValueEl && refs.decQtyBtn && refs.incQtyBtn) {
        refs.qtyValueEl.textContent = cartApi.formatItemQuantity(
          state.qty,
          variety.packType
        );
        refs.decQtyBtn.disabled = state.qty <= 1;
        refs.incQtyBtn.disabled = state.qty >= cartApi.MAX_DOZENS_PER_ITEM;
      }

      const previewSubtotal = selectedSize.priceCents * state.qty;
      if (!refs.addBtn.dataset.feedbackTimer) {
        refs.addBtn.textContent =
          '+ Adicionar ao carrinho · ' + cartApi.formatMoney(previewSubtotal);
      }
    }

    function renderCatalog() {
      const fragment = document.createDocumentFragment();

      VARIETIES.forEach(function (variety, index) {
        cardState.set(variety.id, {
          sizeId: variety.defaultSizeId,
          ripenessId: variety.defaultRipenessId,
          qty: 1,
        });

        const article = document.createElement('article');
        article.className = 'product-card';
        article.dataset.varietyId = variety.id;

        const mediaWrap = document.createElement('div');
        mediaWrap.className = 'product-media';

        const img = document.createElement('img');
        img.src = variety.image;
        img.alt = variety.imageAlt;
        img.width = 800;
        img.height = 446;
        img.loading = index < 2 ? 'eager' : 'lazy';
        img.decoding = 'async';
        if (index === 0) {
          img.setAttribute('fetchpriority', 'high');
        }

        const fallback = document.createElement('div');
        fallback.className = 'product-media-fallback';
        fallback.hidden = true;
        fallback.textContent = '🍌 ' + variety.name;

        img.addEventListener('error', function () {
          img.hidden = true;
          fallback.hidden = false;
        });

        const varietyTag = document.createElement('span');
        varietyTag.className = 'variety-tag';
        varietyTag.textContent = 'Variedade ' + variety.varietyLabel;

        mediaWrap.appendChild(img);
        mediaWrap.appendChild(fallback);
        mediaWrap.appendChild(varietyTag);

        const body = document.createElement('div');
        body.className = 'product-body';

        const header = document.createElement('div');
        header.className = 'product-header';

        const titleWrap = document.createElement('div');
        const heading = document.createElement('h3');
        heading.textContent = variety.name;

        const tagline = document.createElement('p');
        tagline.className = 'product-tagline';
        tagline.textContent = variety.tagline;

        titleWrap.appendChild(heading);
        titleWrap.appendChild(tagline);

        const priceBox = document.createElement('div');
        priceBox.className = 'price-box';

        const priceEl = document.createElement('strong');
        priceEl.className = 'price-value';

        const unitEl = document.createElement('span');
        unitEl.className = 'price-unit';
        unitEl.textContent = variety.unitLabel || 'por dúzia';

        priceBox.appendChild(priceEl);
        priceBox.appendChild(unitEl);

        header.appendChild(titleWrap);
        header.appendChild(priceBox);
        body.appendChild(header);

        const sizeButtons = [];
        if (variety.hasSizeOptions !== false) {
          const sizeSection = document.createElement('div');
          sizeSection.className = 'selector-group';

          const sizeLabel = document.createElement('span');
          sizeLabel.className = 'selector-label';
          sizeLabel.textContent = '1. Escolha o tamanho (preço por dúzia):';

          const sizeGrid = document.createElement('div');
          sizeGrid.className = 'size-options';
          sizeGrid.setAttribute('role', 'group');
          sizeGrid.setAttribute('aria-label', 'Tamanho de ' + variety.name);

          variety.sizes.forEach(function (size) {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'option-btn size-btn';
            btn.dataset.action = 'select-size';
            btn.dataset.varietyId = variety.id;
            btn.dataset.sizeId = size.id;

            const nameSpan = document.createElement('span');
            nameSpan.className = 'option-title';
            nameSpan.textContent = size.label;

            const priceSpan = document.createElement('span');
            priceSpan.className = 'option-meta';
            priceSpan.textContent = cartApi.formatMoney(size.priceCents) + '/dz';

            btn.appendChild(nameSpan);
            btn.appendChild(priceSpan);
            sizeGrid.appendChild(btn);
            sizeButtons.push(btn);
          });

          sizeSection.appendChild(sizeLabel);
          sizeSection.appendChild(sizeGrid);
          body.appendChild(sizeSection);
        } else if (variety.saleSummary) {
          const fixedInfo = document.createElement('div');
          fixedInfo.className = 'fixed-sale-info';

          const fixedLabel = document.createElement('span');
          fixedLabel.className = 'fixed-sale-label';
          fixedLabel.textContent = variety.saleSummary;

          const fixedPrice = document.createElement('strong');
          fixedPrice.className = 'fixed-sale-price';
          fixedPrice.textContent =
            cartApi.formatMoney(variety.sizes[0].priceCents) +
            ' ' +
            variety.unitLabel;

          fixedInfo.appendChild(fixedLabel);
          fixedInfo.appendChild(fixedPrice);
          body.appendChild(fixedInfo);
        }

        const ripenessSection = document.createElement('div');
        ripenessSection.className = 'selector-group';

        const ripenessLabel = document.createElement('span');
        ripenessLabel.className = 'selector-label';
        ripenessLabel.textContent =
          variety.hasSizeOptions !== false
            ? '2. Escolha o ponto de maturação:'
            : 'Escolha o ponto de maturação:';

        const ripenessGrid = document.createElement('div');
        ripenessGrid.className = 'ripeness-options';
        ripenessGrid.setAttribute('role', 'group');
        ripenessGrid.setAttribute('aria-label', 'Maturação de ' + variety.name);

        const ripenessButtons = [];
        RIPENESS_OPTIONS.forEach(function (ripeness) {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'option-btn ripeness-btn';
          btn.dataset.action = 'select-ripeness';
          btn.dataset.varietyId = variety.id;
          btn.dataset.ripenessId = ripeness.id;

          const dot = document.createElement('span');
          dot.className = 'ripeness-dot ripeness-dot--' + ripeness.colorToken;
          dot.setAttribute('aria-hidden', 'true');

          const textWrap = document.createElement('span');
          textWrap.className = 'ripeness-text';

          const titleSpan = document.createElement('span');
          titleSpan.className = 'option-title';
          titleSpan.textContent = ripeness.label;

          textWrap.appendChild(titleSpan);
          btn.appendChild(dot);
          btn.appendChild(textWrap);
          ripenessGrid.appendChild(btn);
          ripenessButtons.push(btn);
        });

        const ripenessDescEl = document.createElement('p');
        ripenessDescEl.className = 'ripeness-description';

        ripenessSection.appendChild(ripenessLabel);
        ripenessSection.appendChild(ripenessGrid);
        ripenessSection.appendChild(ripenessDescEl);
        body.appendChild(ripenessSection);

        const purchaseRow = document.createElement('div');
        purchaseRow.className = 'purchase-row';

        let decQtyBtn = null;
        let qtyValueEl = null;
        let incQtyBtn = null;

        if (!variety.fixedQuantityOnCard) {
          const qtyControl = document.createElement('div');
          qtyControl.className = 'card-qty-stepper';
          qtyControl.setAttribute('role', 'group');
          qtyControl.setAttribute('aria-label', 'Quantidade de dúzias de ' + variety.name);

          decQtyBtn = document.createElement('button');
          decQtyBtn.type = 'button';
          decQtyBtn.className = 'qty-btn';
          decQtyBtn.dataset.action = 'card-dec';
          decQtyBtn.dataset.varietyId = variety.id;
          decQtyBtn.setAttribute('aria-label', 'Diminuir dúzias de ' + variety.name);
          decQtyBtn.textContent = '−';

          qtyValueEl = document.createElement('span');
          qtyValueEl.className = 'card-qty-value';

          incQtyBtn = document.createElement('button');
          incQtyBtn.type = 'button';
          incQtyBtn.className = 'qty-btn';
          incQtyBtn.dataset.action = 'card-inc';
          incQtyBtn.dataset.varietyId = variety.id;
          incQtyBtn.setAttribute('aria-label', 'Aumentar dúzias de ' + variety.name);
          incQtyBtn.textContent = '+';

          qtyControl.appendChild(decQtyBtn);
          qtyControl.appendChild(qtyValueEl);
          qtyControl.appendChild(incQtyBtn);
          purchaseRow.appendChild(qtyControl);
        }

        const addBtn = document.createElement('button');
        addBtn.type = 'button';
        addBtn.className = 'add-btn';
        addBtn.dataset.action = 'add-to-cart';
        addBtn.dataset.varietyId = variety.id;

        purchaseRow.appendChild(addBtn);
        body.appendChild(purchaseRow);

        article.appendChild(mediaWrap);
        article.appendChild(body);
        fragment.appendChild(article);

        cardElements.set(variety.id, {
          priceEl: priceEl,
          sizeButtons: sizeButtons,
          ripenessButtons: ripenessButtons,
          ripenessDescEl: ripenessDescEl,
          decQtyBtn: decQtyBtn,
          qtyValueEl: qtyValueEl,
          incQtyBtn: incQtyBtn,
          addBtn: addBtn,
        });
      });

      productsGrid.replaceChildren(fragment);

      VARIETIES.forEach(function (variety) {
        updateCardView(variety.id);
      });
    }

    function flashAddFeedback(varietyId) {
      const refs = cardElements.get(varietyId);
      if (!refs) {
        return;
      }
      const btn = refs.addBtn;
      if (btn.dataset.feedbackTimer) {
        window.clearTimeout(Number(btn.dataset.feedbackTimer));
      }
      btn.classList.add('is-added');
      btn.textContent = '✓ Adicionado ao carrinho';

      const timerId = window.setTimeout(function () {
        delete btn.dataset.feedbackTimer;
        btn.classList.remove('is-added');
        updateCardView(varietyId);
      }, 1100);
      btn.dataset.feedbackTimer = String(timerId);
    }

    function syncPageNumberInputs(location) {
      if (!location) {
        return;
      }
      if (cepNumeroInput && document.activeElement !== cepNumeroInput) {
        cepNumeroInput.value = location.numero || '';
      }
      if (cepComplementoInput && document.activeElement !== cepComplementoInput) {
        cepComplementoInput.value = location.complemento || '';
      }
      if (cepNumberBox && cepNumeroStatus) {
        const hasNumber = Boolean(location.numero && location.numero.trim().length > 0);
        cepNumberBox.classList.toggle('is-complete', hasNumber);
        cepNumeroStatus.textContent = hasNumber
          ? '✓ Endereço completo! Número ' +
            location.numero +
            (location.complemento ? ' (' + location.complemento + ')' : '') +
            ' pronto para enviar no WhatsApp.'
          : 'Digite o número da casa (ou S/N) acima para liberar a finalização pelo WhatsApp.';
      }
    }

    function syncEditFormFields(location) {
      if (!location) {
        return;
      }
      if (editLogradouro) {
        editLogradouro.value = location.logradouro || '';
      }
      if (editBairro) {
        editBairro.value = location.bairro || '';
      }
      if (editLocalidade) {
        editLocalidade.value = location.localidade || '';
      }
      if (editUf) {
        editUf.value = location.uf || '';
      }
    }

    function renderDrawerCepBlock(location) {
      if (!drawerCepContainer) {
        return;
      }
      const cepOk = cepApi.isCepValidated(location);
      const fullyReady = cepApi.isLocationReady(location);

      const activeInDrawerCep =
        document.activeElement &&
        drawerCepContainer.contains(document.activeElement);
      if (activeInDrawerCep && cepOk) {
        const box = drawerCepContainer.querySelector('.drawer-cep-box');
        if (box) {
          box.classList.toggle('is-valid', fullyReady);
          box.classList.toggle('is-pending', !fullyReady);
          const addr = box.querySelector('.drawer-cep-address');
          if (addr) {
            addr.textContent =
              formatAddressLine(location, true) || 'CEP confirmado.';
          }
          const title = box.querySelector('.drawer-cep-top strong');
          if (title) {
            title.textContent = fullyReady
              ? '✓ Entrega para CEP ' + location.cep
              : 'Quase pronto! Falta o número da casa (' + location.cep + ')';
          }
          return;
        }
      }

      drawerCepContainer.replaceChildren();

      if (cepOk) {
        const box = document.createElement('div');
        box.className = 'drawer-cep-box ' + (fullyReady ? 'is-valid' : 'is-pending');

        const topRow = document.createElement('div');
        topRow.className = 'drawer-cep-top';

        const title = document.createElement('strong');
        title.textContent = fullyReady
          ? '✓ Entrega para CEP ' + location.cep
          : 'Quase pronto! Falta o número da casa (' + location.cep + ')';

        const changeLink = document.createElement('button');
        changeLink.type = 'button';
        changeLink.className = 'link-btn';
        changeLink.textContent = 'Trocar CEP';
        changeLink.addEventListener('click', function () {
          setDrawerOpen(false);
          isChangingCep = true;
          isManualMode = false;
          renderLocation(locationStore.getLocation());
          scrollToCepSection(cepInput);
        });

        topRow.appendChild(title);
        topRow.appendChild(changeLink);

        const addr = document.createElement('p');
        addr.className = 'drawer-cep-address';
        addr.textContent =
          formatAddressLine(location, true) || 'CEP confirmado para entrega.';

        const numGrid = document.createElement('div');
        numGrid.className = 'drawer-number-grid';

        const numInput = document.createElement('input');
        numInput.type = 'text';
        numInput.maxLength = 20;
        numInput.placeholder = 'Número da casa *';
        numInput.setAttribute('aria-label', 'Número da casa');
        numInput.value = location.numero || '';

        const compInput = document.createElement('input');
        compInput.type = 'text';
        compInput.maxLength = 80;
        compInput.placeholder = 'Complemento (opcional)';
        compInput.setAttribute('aria-label', 'Complemento');
        compInput.value = location.complemento || '';

        numInput.addEventListener('input', function () {
          locationStore.updateDetails({ numero: numInput.value });
        });

        compInput.addEventListener('input', function () {
          locationStore.updateDetails({ complemento: compInput.value });
        });

        numGrid.appendChild(numInput);
        numGrid.appendChild(compInput);

        box.appendChild(topRow);
        box.appendChild(addr);
        box.appendChild(numGrid);
        drawerCepContainer.appendChild(box);
        return;
      }

      const box = document.createElement('div');
      box.className = 'drawer-cep-box is-pending';

      const heading = document.createElement('strong');
      heading.textContent = 'Informe seu CEP e número para finalizar no WhatsApp';

      const desc = document.createElement('p');
      desc.className = 'drawer-cep-desc';
      desc.textContent =
        'O CEP e o número da casa são obrigatórios para o feirante saber onde entregar seu pedido.';

      const form = document.createElement('form');
      form.className = 'drawer-cep-form';
      form.noValidate = true;

      const input = document.createElement('input');
      input.type = 'text';
      input.inputMode = 'numeric';
      input.maxLength = 9;
      input.placeholder = '00000-000';
      input.autocomplete = 'postal-code';
      input.setAttribute('aria-label', 'CEP para entrega');
      if (cepInput && cepInput.value) {
        input.value = cepInput.value;
      }

      const submitBtn = document.createElement('button');
      submitBtn.type = 'submit';
      submitBtn.className = 'btn-secondary';
      submitBtn.textContent = isLookingUpCep ? 'Buscando...' : 'Buscar CEP';
      submitBtn.disabled = isLookingUpCep;

      const feedback = document.createElement('p');
      feedback.className = 'cep-feedback';
      feedback.hidden = true;

      input.addEventListener('input', function () {
        input.value = cepApi.formatCep(input.value);
        if (cepInput) {
          cepInput.value = input.value;
        }
        setCepFeedback(feedback, '', '');
        if (cepApi.isValidCepFormat(input.value)) {
          handleCepSubmit(input.value, feedback, submitBtn, true);
        }
      });

      form.addEventListener('submit', function (event) {
        event.preventDefault();
        handleCepSubmit(input.value, feedback, submitBtn, true);
      });

      form.appendChild(input);
      form.appendChild(submitBtn);

      box.appendChild(heading);
      box.appendChild(desc);
      box.appendChild(form);
      box.appendChild(feedback);
      drawerCepContainer.appendChild(box);
    }

    function updateCheckoutState() {
      const snapshot = cartStore.getSnapshot();
      const location = locationStore.getLocation();
      const hasItems = snapshot.items.length > 0;
      const cepOk = cepApi.isCepValidated(location);
      const ready = cepApi.isLocationReady(location);

      checkoutBtn.disabled = !(hasItems && ready);

      if (!checkoutHintEl) {
        return;
      }

      if (!hasItems && !cepOk) {
        checkoutHintEl.textContent =
          'Adicione suas bananas ao carrinho, informe seu CEP e o número da casa para liberar o WhatsApp.';
        checkoutHintEl.className = 'checkout-hint';
      } else if (!hasItems) {
        checkoutHintEl.textContent =
          'Escolha pelo menos uma banana no catálogo para enviar seu pedido.';
        checkoutHintEl.className = 'checkout-hint';
      } else if (!cepOk) {
        checkoutHintEl.textContent =
          'Informe e valide seu CEP acima para liberar o WhatsApp.';
        checkoutHintEl.className = 'checkout-hint is-warning';
      } else if (!ready) {
        checkoutHintEl.textContent =
          'Falta apenas informar o número da casa (ou S/N) acima para liberar o WhatsApp.';
        checkoutHintEl.className = 'checkout-hint is-warning';
      } else {
        checkoutHintEl.textContent =
          'Tudo pronto! Ao clicar, seu pedido completo será aberto no WhatsApp (' +
          STORE_CONFIG.whatsappDisplay +
          ').';
        checkoutHintEl.className = 'checkout-hint is-ready';
      }
    }

    function renderLocation(location) {
      const cepOk = cepApi.isCepValidated(location);
      const fullyReady = cepApi.isLocationReady(location);

      if (navCepLabel) {
        navCepLabel.textContent = formatCompactLocation(location);
      }
      if (navCepBtn) {
        navCepBtn.classList.toggle('has-cep', fullyReady);
        navCepBtn.classList.toggle('needs-number', cepOk && !fullyReady);
      }

      if (whatsappBtn) {
        whatsappBtn.classList.toggle('is-locked', !fullyReady);
      }

      const showSearchForm = !isManualMode && (!cepOk || isChangingCep);
      if (cepForm) {
        cepForm.hidden = !showSearchForm;
      }
      if (cepManualForm) {
        cepManualForm.hidden = !isManualMode;
      }
      if (cepResultCard) {
        cepResultCard.hidden = isManualMode || !cepOk || isChangingCep;
      }

      if (!isManualMode && cepOk && !isChangingCep) {
        if (cepSummaryCep) {
          cepSummaryCep.textContent = 'CEP ' + location.cep + ' encontrado';
        }
        if (cepSummaryAddress) {
          const line = formatAddressLine(location, false);
          cepSummaryAddress.textContent =
            line ||
            'CEP encontrado! Se quiser, clique em "Corrigir rua ou bairro" para complementar.';
        }
        syncPageNumberInputs(location);
        if (cepEditForm) {
          cepEditForm.hidden = !isEditAddressOpen;
        }
        if (cepEditToggleBtn) {
          cepEditToggleBtn.textContent = isEditAddressOpen
            ? 'Fechar edição'
            : 'Corrigir rua ou bairro';
        }
        syncEditFormFields(location);
      } else if (cepEditForm) {
        cepEditForm.hidden = true;
      }

      renderDrawerCepBlock(location);
      updateCheckoutState();
    }

    async function handleCepSubmit(
      rawValue,
      targetFeedbackEl,
      targetButtonEl,
      fromDrawer
    ) {
      const formatted = cepApi.formatCep(rawValue);
      if (cepInput) {
        cepInput.value = formatted;
      }

      if (!cepApi.isValidCepFormat(formatted)) {
        setCepFeedback(
          targetFeedbackEl || cepFeedback,
          'error',
          'Por favor, informe um CEP completo com 8 números (exemplo: 01001-000).'
        );
        return;
      }

      const reqId = ++activeRequestSeq;
      isLookingUpCep = true;
      if (cepSubmitBtn) {
        cepSubmitBtn.disabled = true;
        cepSubmitBtn.textContent = 'Buscando...';
      }
      if (targetButtonEl && targetButtonEl !== cepSubmitBtn) {
        targetButtonEl.disabled = true;
        targetButtonEl.textContent = 'Buscando...';
      }
      setCepFeedback(
        targetFeedbackEl || cepFeedback,
        'info',
        'Buscando seu endereço rapidamente...'
      );

      const result = await cepApi.lookupCep(formatted);

      if (reqId !== activeRequestSeq) {
        return;
      }

      isLookingUpCep = false;
      if (cepSubmitBtn) {
        cepSubmitBtn.disabled = false;
        cepSubmitBtn.textContent = 'Buscar CEP';
      }

      if (!result.ok) {
        setCepFeedback(
          targetFeedbackEl || cepFeedback,
          'error',
          result.message
        );
        if (targetButtonEl && targetButtonEl !== cepSubmitBtn) {
          targetButtonEl.disabled = false;
          targetButtonEl.textContent = 'Buscar CEP';
        }
        if (result.errorCode === 'network_error' && !fromDrawer) {
          isManualMode = true;
          if (manualCep) {
            manualCep.value = formatted;
          }
          renderLocation(locationStore.getLocation());
        }
        return;
      }

      isManualMode = false;
      isChangingCep = false;
      isEditAddressOpen = false;
      setCepFeedback(cepFeedback, '', '');

      const saved = locationStore.setLocation(result.location);

      if (fromDrawer) {
        const drawerNumberInput = drawerCepContainer
          ? drawerCepContainer.querySelector('input[aria-label="Número da casa"]')
          : null;
        if (drawerNumberInput) {
          drawerNumberInput.focus();
        }
      } else if (cepNumeroInput && (!saved || !saved.numero)) {
        window.setTimeout(function () {
          cepNumeroInput.focus();
        }, 40);
      }

      if (saved && saved.numero) {
        showToast('CEP ' + saved.cep + ' confirmado!');
      } else {
        showToast('CEP encontrado! Agora informe o número da casa.');
      }
    }

    function createEmptyCartNode() {
      const empty = document.createElement('p');
      empty.className = 'empty';
      empty.appendChild(document.createTextNode('Seu carrinho ainda está vazio.'));
      empty.appendChild(document.createElement('br'));
      empty.appendChild(
        document.createTextNode(
          'Escolha a variedade, o tamanho e o ponto de maturação para começar!'
        )
      );
      return empty;
    }

    function createCartItemNode(item) {
      const row = document.createElement('div');
      row.className = 'cart-item';

      const info = document.createElement('div');
      info.className = 'cart-item-info';

      const title = document.createElement('strong');
      title.className = 'cart-item-title';
      title.textContent = item.name;

      const specs = document.createElement('p');
      specs.className = 'cart-item-specs';
      specs.textContent = item.hasSizeOptions
        ? 'Variedade ' +
          item.varietyLabel +
          ' • Tamanho ' +
          item.sizeLabel +
          ' • Maturação ' +
          item.ripenessLabel
        : 'Variedade ' +
          item.varietyLabel +
          ' • Maturação ' +
          item.ripenessLabel;

      const pricing = document.createElement('p');
      pricing.className = 'cart-item-pricing';
      pricing.textContent =
        item.formattedQty +
        ' × ' +
        cartApi.formatMoney(item.priceCents) +
        ' (' +
        item.unitLabel +
        ') = ';

      const subtotalStrong = document.createElement('strong');
      subtotalStrong.textContent = cartApi.formatMoney(item.subtotalCents);
      pricing.appendChild(subtotalStrong);

      info.appendChild(title);
      info.appendChild(specs);
      info.appendChild(pricing);

      const controls = document.createElement('div');
      controls.className = 'cart-item-controls';

      const stepper = document.createElement('div');
      stepper.className = 'qty-stepper';
      stepper.setAttribute('role', 'group');
      stepper.setAttribute('aria-label', 'Quantidade de ' + item.name);

      const decBtn = document.createElement('button');
      decBtn.type = 'button';
      decBtn.className = 'qty-btn';
      decBtn.dataset.action = 'decrement';
      decBtn.dataset.itemKey = item.key;
      decBtn.setAttribute('aria-label', 'Diminuir quantidade de ' + item.name);
      decBtn.textContent = '−';

      const qtyValue = document.createElement('span');
      qtyValue.className = 'qty-value';
      qtyValue.textContent = String(item.qty);

      const incBtn = document.createElement('button');
      incBtn.type = 'button';
      incBtn.className = 'qty-btn';
      incBtn.dataset.action = 'increment';
      incBtn.dataset.itemKey = item.key;
      incBtn.setAttribute('aria-label', 'Aumentar quantidade de ' + item.name);
      incBtn.disabled = item.qty >= cartApi.MAX_DOZENS_PER_ITEM;
      incBtn.textContent = '+';

      stepper.appendChild(decBtn);
      stepper.appendChild(qtyValue);
      stepper.appendChild(incBtn);

      const removeBtn = document.createElement('button');
      removeBtn.type = 'button';
      removeBtn.className = 'remove-btn';
      removeBtn.dataset.action = 'remove';
      removeBtn.dataset.itemKey = item.key;
      removeBtn.setAttribute('aria-label', 'Remover ' + item.name + ' do carrinho');
      removeBtn.textContent = 'Remover';

      controls.appendChild(stepper);
      controls.appendChild(removeBtn);

      row.appendChild(info);
      row.appendChild(controls);

      return row;
    }

    function renderCart(snapshot) {
      if (cartCountBadge) {
        cartCountBadge.textContent = String(snapshot.totalDozens);
        cartCountBadge.classList.toggle('is-visible', snapshot.totalDozens > 0);
      }

      if (cartToggleBtn) {
        const label =
          snapshot.totalDozens > 0
            ? 'Abrir carrinho (' +
              snapshot.totalDozens +
              (snapshot.totalDozens === 1 ? ' item)' : ' itens)')
            : 'Abrir carrinho (vazio)';
        cartToggleBtn.setAttribute('aria-label', label);
      }

      totalEl.textContent = cartApi.formatMoney(snapshot.totalCents);

      const hasItems = snapshot.items.length > 0;
      if (clearCartBtn) {
        clearCartBtn.hidden = !hasItems;
      }

      if (!hasItems) {
        itemsContainer.replaceChildren(createEmptyCartNode());
      } else {
        const fragment = document.createDocumentFragment();
        snapshot.items.forEach(function (item) {
          fragment.appendChild(createCartItemNode(item));
        });
        itemsContainer.replaceChildren(fragment);
      }

      updateCheckoutState();
    }

    function setDrawerOpen(open) {
      const isOpen = drawer.classList.contains('open');
      if (open === isOpen) {
        return;
      }

      drawer.classList.toggle('open', open);
      drawer.setAttribute('aria-hidden', String(!open));
      document.body.classList.toggle('drawer-open', open);

      if (drawerBackdrop) {
        drawerBackdrop.classList.toggle('open', open);
        drawerBackdrop.setAttribute('aria-hidden', String(!open));
      }

      if (cartToggleBtn) {
        cartToggleBtn.setAttribute('aria-expanded', String(open));
      }

      if (open) {
        lastFocusedElement = document.activeElement;
        if (drawerCloseBtn) {
          drawerCloseBtn.focus();
        }
      } else if (lastFocusedElement && typeof lastFocusedElement.focus === 'function') {
        lastFocusedElement.focus();
      }
    }

    // Eventos dos cards do catálogo
    productsGrid.addEventListener('click', function (event) {
      const btn = event.target.closest('button[data-action]');
      if (!btn) {
        return;
      }

      const action = btn.dataset.action;
      const varietyId = btn.dataset.varietyId;
      const state = cardState.get(varietyId);
      if (!state) {
        return;
      }

      if (action === 'select-size' && btn.dataset.sizeId) {
        state.sizeId = btn.dataset.sizeId;
        updateCardView(varietyId);
      } else if (action === 'select-ripeness' && btn.dataset.ripenessId) {
        state.ripenessId = btn.dataset.ripenessId;
        updateCardView(varietyId);
      } else if (action === 'card-dec') {
        state.qty = Math.max(1, state.qty - 1);
        updateCardView(varietyId);
      } else if (action === 'card-inc') {
        state.qty = Math.min(cartApi.MAX_DOZENS_PER_ITEM, state.qty + 1);
        updateCardView(varietyId);
      } else if (action === 'add-to-cart') {
        const variety = catalog.getVarietyById(varietyId);
        const size = catalog.getSizeById(varietyId, state.sizeId);
        const ripeness = catalog.getRipenessById(state.ripenessId);
        if (!variety || !size || !ripeness) {
          return;
        }

        const qtyToAdd = variety.fixedQuantityOnCard ? 1 : state.qty;
        cartStore.addItem({
          varietyId: variety.id,
          sizeId: size.id,
          ripenessId: ripeness.id,
          qty: qtyToAdd,
        });

        flashAddFeedback(variety.id);
        const qtyLabel = cartApi.formatItemQuantity(qtyToAdd, variety.packType);
        const detailLabel =
          variety.hasSizeOptions !== false
            ? size.label + ' · ' + ripeness.label
            : ripeness.label;
        showToast(
          qtyLabel + ' de ' + variety.name + ' (' + detailLabel + ') no carrinho!'
        );
      }
    });

    // Eventos do carrinho
    itemsContainer.addEventListener('click', function (event) {
      const btn = event.target.closest('button[data-action]');
      if (!btn) {
        return;
      }
      const action = btn.dataset.action;
      const key = btn.dataset.itemKey;
      if (!key) {
        return;
      }

      if (action === 'increment') {
        cartStore.incrementItem(key);
      } else if (action === 'decrement') {
        cartStore.decrementItem(key);
      } else if (action === 'remove') {
        cartStore.removeItem(key);
      }
    });

    if (clearCartBtn) {
      clearCartBtn.addEventListener('click', function () {
        cartStore.clear();
        showToast('Carrinho esvaziado.');
      });
    }

    if (cartToggleBtn) {
      cartToggleBtn.addEventListener('click', function () {
        setDrawerOpen(!drawer.classList.contains('open'));
      });
    }

    if (drawerCloseBtn) {
      drawerCloseBtn.addEventListener('click', function () {
        setDrawerOpen(false);
      });
    }

    if (drawerBackdrop) {
      drawerBackdrop.addEventListener('click', function () {
        setDrawerOpen(false);
      });
    }

    // Eventos de CEP e Número na página principal
    if (cepInput) {
      cepInput.addEventListener('input', function () {
        cepInput.value = cepApi.formatCep(cepInput.value);
        setCepFeedback(cepFeedback, '', '');
        if (cepApi.isValidCepFormat(cepInput.value)) {
          handleCepSubmit(cepInput.value, cepFeedback, cepSubmitBtn, false);
        }
      });
    }

    if (cepForm) {
      cepForm.addEventListener('submit', function (event) {
        event.preventDefault();
        handleCepSubmit(
          cepInput ? cepInput.value : '',
          cepFeedback,
          cepSubmitBtn,
          false
        );
      });
    }

    if (cepNumeroInput) {
      cepNumeroInput.addEventListener('input', function () {
        locationStore.updateDetails({ numero: cepNumeroInput.value });
      });
    }

    if (cepComplementoInput) {
      cepComplementoInput.addEventListener('input', function () {
        locationStore.updateDetails({ complemento: cepComplementoInput.value });
      });
    }

    if (cepChangeBtn) {
      cepChangeBtn.addEventListener('click', function () {
        const current = locationStore.getLocation();
        isChangingCep = true;
        isManualMode = false;
        isEditAddressOpen = false;
        renderLocation(current);
        if (cepInput) {
          cepInput.value = current ? current.cep : '';
          cepInput.focus();
          cepInput.select();
        }
      });
    }

    if (cepEditToggleBtn) {
      cepEditToggleBtn.addEventListener('click', function () {
        isEditAddressOpen = !isEditAddressOpen;
        renderLocation(locationStore.getLocation());
      });
    }

    if (cepEditCancelBtn) {
      cepEditCancelBtn.addEventListener('click', function () {
        isEditAddressOpen = false;
        renderLocation(locationStore.getLocation());
      });
    }

    if (cepEditForm) {
      cepEditForm.addEventListener('submit', function (event) {
        event.preventDefault();
        locationStore.updateDetails({
          logradouro: editLogradouro ? editLogradouro.value : '',
          bairro: editBairro ? editBairro.value : '',
          localidade: editLocalidade ? editLocalidade.value : '',
          uf: editUf ? editUf.value : '',
        });
        isEditAddressOpen = false;
        showToast('Dados de endereço atualizados!');
      });
    }

    // Fallback manual de endereço
    if (manualCep) {
      manualCep.addEventListener('input', function () {
        manualCep.value = cepApi.formatCep(manualCep.value);
      });
    }

    if (cepManualForm) {
      cepManualForm.addEventListener('submit', function (event) {
        event.preventDefault();
        const res = locationStore.setManualLocation({
          cep: manualCep ? manualCep.value : '',
          logradouro: manualLogradouro ? manualLogradouro.value : '',
          numero: manualNumero ? manualNumero.value : '',
          complemento: manualComplemento ? manualComplemento.value : '',
          bairro: manualBairro ? manualBairro.value : '',
          localidade: manualLocalidade ? manualLocalidade.value : '',
          uf: manualUf ? manualUf.value : '',
        });
        if (!res.ok) {
          setCepFeedback(cepManualFeedback, 'error', res.message);
          return;
        }
        setCepFeedback(cepManualFeedback, '', '');
        isManualMode = false;
        isChangingCep = false;
        renderLocation(res.location);
        showToast('Endereço confirmado com sucesso!');
      });
    }

    if (cepManualCancelBtn) {
      cepManualCancelBtn.addEventListener('click', function () {
        isManualMode = false;
        setCepFeedback(cepManualFeedback, '', '');
        setCepFeedback(cepFeedback, '', '');
        renderLocation(locationStore.getLocation());
        if (cepInput) {
          cepInput.focus();
        }
      });
    }

    if (navCepBtn) {
      navCepBtn.addEventListener('click', function () {
        const current = locationStore.getLocation();
        const cepOk = cepApi.isCepValidated(current);
        if (!cepOk) {
          isChangingCep = true;
          renderLocation(current);
          scrollToCepSection(cepInput);
          return;
        }
        if (!cepApi.isLocationReady(current)) {
          isChangingCep = false;
          renderLocation(current);
          scrollToCepSection(cepNumeroInput);
          return;
        }
        scrollToCepSection(cepNumeroInput);
      });
    }

    if (whatsappBtn) {
      whatsappBtn.addEventListener('click', function () {
        const location = locationStore.getLocation();
        const url = cartApi.buildWhatsAppDirectContactUrl(location, STORE_CONFIG);
        if (!url) {
          if (!cepApi.isCepValidated(location)) {
            showToast('Informe e valide seu CEP primeiro para falar no WhatsApp!');
            isChangingCep = true;
            renderLocation(location);
            scrollToCepSection(cepInput);
          } else {
            showToast('Informe o número da casa para liberar o WhatsApp!');
            isChangingCep = false;
            renderLocation(location);
            scrollToCepSection(cepNumeroInput);
          }
          return;
        }
        window.open(url, '_blank', 'noopener,noreferrer');
      });
    }

    checkoutBtn.addEventListener('click', function () {
      const snapshot = cartStore.getSnapshot();
      const location = locationStore.getLocation();

      if (snapshot.items.length === 0) {
        showToast('Adicione pelo menos uma banana ao carrinho.');
        return;
      }

      if (!cepApi.isCepValidated(location)) {
        showToast('Por favor, informe e valide seu CEP antes de abrir o WhatsApp.');
        renderDrawerCepBlock(location);
        return;
      }

      if (!cepApi.isLocationReady(location)) {
        showToast('Informe o número da casa antes de enviar o pedido.');
        renderDrawerCepBlock(location);
        const drawerNumberInput = drawerCepContainer
          ? drawerCepContainer.querySelector('input[aria-label="Número da casa"]')
          : null;
        if (drawerNumberInput) {
          drawerNumberInput.focus();
        }
        return;
      }

      const url = cartApi.buildWhatsAppOrderUrl(snapshot, location, STORE_CONFIG);
      if (!url) {
        return;
      }
      window.open(url, '_blank', 'noopener,noreferrer');
    });

    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && drawer.classList.contains('open')) {
        setDrawerOpen(false);
      }
    });

    window.addEventListener('storage', function (event) {
      if (event.key === STORE_CONFIG.cartStorageKey) {
        renderCart(cartStore.load());
      } else if (event.key === STORE_CONFIG.locationStorageKey) {
        renderLocation(locationStore.load());
      }
    });

    cartStore.subscribe(renderCart);
    locationStore.subscribe(renderLocation);

    renderCatalog();
    renderLocation(locationStore.getLocation());
    renderCart(cartStore.getSnapshot());
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initApp);
  } else {
    initApp();
  }
})(window, document);

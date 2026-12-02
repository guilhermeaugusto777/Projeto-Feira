(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(
      require('./catalog.js'),
      require('./cep.js')
    );
  } else {
    root.BananaGuedesCart = factory(
      root.BananaGuedesCatalog,
      root.BananaGuedesCep
    );
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (catalog, cepApi) {
  'use strict';

  const MAX_DOZENS_PER_ITEM = 50;

  function formatMoney(cents, locale, currency) {
    const safeCents = Number.isFinite(cents) ? cents : 0;
    const loc = locale || (catalog && catalog.STORE_CONFIG.locale) || 'pt-BR';
    const cur = currency || (catalog && catalog.STORE_CONFIG.currency) || 'BRL';

    // Normaliza espaço não quebrável (\u00a0) para espaço comum para manter consistência no texto do WhatsApp e testes.
    return (safeCents / 100)
      .toLocaleString(loc, {
        style: 'currency',
        currency: cur,
      })
      .replace(/\u00a0/g, ' ');
  }

  function formatDozens(qty) {
    const safeQty = Math.max(0, Math.floor(Number(qty) || 0));
    return safeQty === 1 ? '1 dúzia' : safeQty + ' dúzias';
  }

  function formatItemQuantity(qty, packType) {
    const safeQty = Math.max(0, Math.floor(Number(qty) || 0));
    if (packType === 'three_units') {
      if (safeQty === 1) {
        return '3 unidades';
      }
      return safeQty + ' porções (' + safeQty * 3 + ' unidades)';
    }
    return formatDozens(safeQty);
  }

  function sanitizePhone(phone) {
    return String(phone || '').replace(/\D+/g, '');
  }

  function makeItemKey(varietyId, sizeId, ripenessId) {
    return String(varietyId) + '::' + String(sizeId) + '::' + String(ripenessId);
  }

  function createCartStore(options) {
    const opts = options || {};
    const cat = opts.catalog || catalog;
    const storage = typeof opts.storage !== 'undefined' ? opts.storage : null;
    const storageKey =
      opts.storageKey ||
      (cat ? cat.STORE_CONFIG.cartStorageKey : 'banana_guedes_cart_v1');

    /** @type {Array<{ varietyId: string, sizeId: string, ripenessId: string, qty: number }>} */
    let entries = [];
    const listeners = new Set();

    function clampQty(qty) {
      const parsed = Math.floor(Number(qty));
      if (!Number.isFinite(parsed) || parsed <= 0) {
        return 0;
      }
      return Math.min(parsed, MAX_DOZENS_PER_ITEM);
    }

    function resolveSelection(varietyId, sizeId, ripenessId) {
      if (!cat) {
        return null;
      }
      const variety = cat.getVarietyById(varietyId);
      if (!variety) {
        return null;
      }
      const size = cat.getSizeById(variety.id, sizeId);
      if (!size) {
        return null;
      }
      const ripeness = cat.getRipenessById(ripenessId);
      if (!ripeness) {
        return null;
      }
      return {
        variety: variety,
        size: size,
        ripeness: ripeness,
      };
    }

    function getSnapshot() {
      let totalDozens = 0;
      let totalCents = 0;
      const items = [];

      entries.forEach(function (entry) {
        const resolved = resolveSelection(
          entry.varietyId,
          entry.sizeId,
          entry.ripenessId
        );
        if (!resolved) {
          return;
        }
        const subtotalCents = resolved.size.priceCents * entry.qty;
        const packType = resolved.variety.packType || 'dozen';
        const unitLabel = resolved.variety.unitLabel || 'por dúzia';
        const whatsappUnitPriceLabel =
          resolved.variety.whatsappUnitPriceLabel || 'Valor por dúzia';
        const hasSizeOptions = resolved.variety.hasSizeOptions !== false;

        totalDozens += entry.qty;
        totalCents += subtotalCents;

        items.push({
          key: makeItemKey(
            resolved.variety.id,
            resolved.size.id,
            resolved.ripeness.id
          ),
          varietyId: resolved.variety.id,
          name: resolved.variety.name,
          varietyLabel: resolved.variety.varietyLabel,
          hasSizeOptions: hasSizeOptions,
          sizeId: resolved.size.id,
          sizeLabel: resolved.size.label,
          ripenessId: resolved.ripeness.id,
          ripenessLabel: resolved.ripeness.label,
          packType: packType,
          unitLabel: unitLabel,
          whatsappUnitPriceLabel: whatsappUnitPriceLabel,
          priceCents: resolved.size.priceCents,
          qty: entry.qty,
          formattedQty: formatItemQuantity(entry.qty, packType),
          subtotalCents: subtotalCents,
        });
      });

      return {
        items: items,
        totalDozens: totalDozens,
        totalItemsCount: items.length,
        totalCents: totalCents,
      };
    }

    function persist() {
      if (!storage || typeof storage.setItem !== 'function') {
        return;
      }
      try {
        storage.setItem(storageKey, JSON.stringify(entries));
      } catch (_err) {
        // Ignora erro de armazenamento privado/cota sem quebrar o carrinho.
      }
    }

    function notify() {
      const snapshot = getSnapshot();
      listeners.forEach(function (listener) {
        listener(snapshot);
      });
      return snapshot;
    }

    function load() {
      if (!storage || typeof storage.getItem !== 'function') {
        entries = [];
        return getSnapshot();
      }

      try {
        const raw = storage.getItem(storageKey);
        if (!raw) {
          entries = [];
          return getSnapshot();
        }
        const parsed = JSON.parse(raw);
        if (!Array.isArray(parsed)) {
          entries = [];
          return getSnapshot();
        }

        const deduped = new Map();
        parsed.forEach(function (item) {
          if (!item || typeof item !== 'object') {
            return;
          }
          const resolved = resolveSelection(
            item.varietyId,
            item.sizeId,
            item.ripenessId
          );
          if (!resolved) {
            return;
          }
          const qty = clampQty(item.qty);
          if (qty <= 0) {
            return;
          }
          const key = makeItemKey(
            resolved.variety.id,
            resolved.size.id,
            resolved.ripeness.id
          );
          const existing = deduped.get(key);
          if (existing) {
            existing.qty = Math.min(existing.qty + qty, MAX_DOZENS_PER_ITEM);
          } else {
            deduped.set(key, {
              varietyId: resolved.variety.id,
              sizeId: resolved.size.id,
              ripenessId: resolved.ripeness.id,
              qty: qty,
            });
          }
        });

        entries = Array.from(deduped.values());
      } catch (_err) {
        entries = [];
      }

      return getSnapshot();
    }

    function addItem(selection) {
      if (!selection || typeof selection !== 'object') {
        return getSnapshot();
      }

      const resolved = resolveSelection(
        selection.varietyId,
        selection.sizeId,
        selection.ripenessId
      );
      if (!resolved) {
        return getSnapshot();
      }

      const step = clampQty(
        typeof selection.qty === 'undefined' ? 1 : selection.qty
      );
      if (step <= 0) {
        return getSnapshot();
      }

      const existing = entries.find(function (entry) {
        return (
          entry.varietyId === resolved.variety.id &&
          entry.sizeId === resolved.size.id &&
          entry.ripenessId === resolved.ripeness.id
        );
      });

      if (existing) {
        existing.qty = Math.min(existing.qty + step, MAX_DOZENS_PER_ITEM);
      } else {
        entries.push({
          varietyId: resolved.variety.id,
          sizeId: resolved.size.id,
          ripenessId: resolved.ripeness.id,
          qty: step,
        });
      }

      persist();
      return notify();
    }

    function findIndexByKey(key) {
      return entries.findIndex(function (entry) {
        return (
          makeItemKey(entry.varietyId, entry.sizeId, entry.ripenessId) === key
        );
      });
    }

    function incrementItem(key) {
      const idx = findIndexByKey(key);
      if (idx === -1) {
        return getSnapshot();
      }
      entries[idx].qty = Math.min(entries[idx].qty + 1, MAX_DOZENS_PER_ITEM);
      persist();
      return notify();
    }

    function decrementItem(key) {
      const idx = findIndexByKey(key);
      if (idx === -1) {
        return getSnapshot();
      }
      if (entries[idx].qty <= 1) {
        entries.splice(idx, 1);
      } else {
        entries[idx].qty -= 1;
      }
      persist();
      return notify();
    }

    function removeItem(key) {
      const idx = findIndexByKey(key);
      if (idx === -1) {
        return getSnapshot();
      }
      entries.splice(idx, 1);
      persist();
      return notify();
    }

    function clear() {
      if (entries.length === 0) {
        return getSnapshot();
      }
      entries = [];
      persist();
      return notify();
    }

    function subscribe(listener) {
      if (typeof listener !== 'function') {
        return function () {};
      }
      listeners.add(listener);
      return function () {
        listeners.delete(listener);
      };
    }

    load();

    return {
      addItem: addItem,
      incrementItem: incrementItem,
      decrementItem: decrementItem,
      removeItem: removeItem,
      clear: clear,
      getSnapshot: getSnapshot,
      load: load,
      subscribe: subscribe,
    };
  }

  function buildLocationLines(location) {
    const lines = ['- CEP: ' + location.cep];
    if (location.logradouro) {
      lines.push('- Rua: ' + location.logradouro);
    }
    if (location.numero) {
      lines.push('- Número: ' + location.numero);
    }
    if (location.complemento) {
      lines.push('- Complemento: ' + location.complemento);
    }
    if (location.bairro) {
      lines.push('- Bairro: ' + location.bairro);
    }
    if (location.localidade) {
      lines.push('- Cidade: ' + location.localidade);
    }
    if (location.uf) {
      lines.push('- Estado: ' + location.uf);
    }
    return lines;
  }

  /**
   * Constrói a mensagem completa do pedido para o WhatsApp da Banana Guedes.
   * Exige carrinho com itens e CEP + número obrigatoriamente validados.
   */
  function buildWhatsAppOrderMessage(snapshot, location, config) {
    const cfg = config || (catalog && catalog.STORE_CONFIG) || {};
    const hasItems =
      snapshot && Array.isArray(snapshot.items) && snapshot.items.length > 0;
    const hasValidLocation = cepApi ? cepApi.isLocationReady(location) : false;

    if (!hasItems || !hasValidLocation) {
      return '';
    }

    const brandName = cfg.brandName || 'Banana Guedes';
    const itemBlocks = snapshot.items.map(function (item, index) {
      const unitFormatted = formatMoney(
        item.priceCents,
        cfg.locale,
        cfg.currency
      );
      const subtotalFormatted = formatMoney(
        item.subtotalCents,
        cfg.locale,
        cfg.currency
      );

      const lines = [
        index + 1 + '. ' + item.name,
        '   - Variedade: ' + item.varietyLabel,
      ];

      if (item.hasSizeOptions !== false) {
        lines.push('   - Tamanho: ' + item.sizeLabel);
      }

      lines.push('   - Maturação: ' + item.ripenessLabel);
      lines.push(
        '   - Quantidade: ' +
          (item.formattedQty || formatItemQuantity(item.qty, item.packType))
      );
      lines.push(
        '   - ' +
          (item.whatsappUnitPriceLabel || 'Valor por dúzia') +
          ': ' +
          unitFormatted
      );
      lines.push('   - Subtotal: ' + subtotalFormatted);

      return lines.join('\n');
    });

    const totalFormatted = formatMoney(
      snapshot.totalCents,
      cfg.locale,
      cfg.currency
    );

    const locationLines = buildLocationLines(location);

    return [
      'Olá! Tudo bem? Gostaria de fazer um pedido na ' + brandName + ':',
      '',
      '*Meu pedido:*',
      '',
      itemBlocks.join('\n\n'),
      '',
      '*Total dos produtos: ' + totalFormatted + '*',
      '',
      '*Informações de localização:*',
      locationLines.join('\n'),
      '',
      'Aguardo a confirmação do pedido. Muito obrigado!',
    ].join('\n');
  }

  function buildWhatsAppOrderUrl(snapshot, location, config) {
    const cfg = config || (catalog && catalog.STORE_CONFIG) || {};
    const message = buildWhatsAppOrderMessage(snapshot, location, cfg);
    if (!message) {
      return null;
    }

    const phone = sanitizePhone(cfg.whatsappPhone);
    if (!phone) {
      return null;
    }

    return 'https://wa.me/' + phone + '?text=' + encodeURIComponent(message);
  }

  /**
   * Link direto para conversar com o feirante pelo WhatsApp.
   * Também exige CEP e número validados conforme regra obrigatória do projeto.
   */
  function buildWhatsAppDirectContactUrl(location, config) {
    const cfg = config || (catalog && catalog.STORE_CONFIG) || {};
    const hasValidLocation = cepApi ? cepApi.isLocationReady(location) : false;
    if (!hasValidLocation) {
      return null;
    }

    const phone = sanitizePhone(cfg.whatsappPhone);
    if (!phone) {
      return null;
    }

    const brandName = cfg.brandName || 'Banana Guedes';
    const message = [
      'Olá! Tudo bem? Vim pelo site da ' + brandName + ' e gostaria de tirar uma dúvida.',
      '',
      '*Informações de localização:*',
      buildLocationLines(location).join('\n'),
    ].join('\n');

    return 'https://wa.me/' + phone + '?text=' + encodeURIComponent(message);
  }

  return {
    MAX_DOZENS_PER_ITEM: MAX_DOZENS_PER_ITEM,
    formatMoney: formatMoney,
    formatDozens: formatDozens,
    formatItemQuantity: formatItemQuantity,
    sanitizePhone: sanitizePhone,
    makeItemKey: makeItemKey,
    createCartStore: createCartStore,
    buildWhatsAppOrderMessage: buildWhatsAppOrderMessage,
    buildWhatsAppOrderUrl: buildWhatsAppOrderUrl,
    buildWhatsAppDirectContactUrl: buildWhatsAppDirectContactUrl,
  };
});

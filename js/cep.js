(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('./catalog.js'));
  } else {
    root.BananaGuedesCep = factory(root.BananaGuedesCatalog);
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (catalog) {
  'use strict';

  const PROVIDER_TIMEOUT_MS = 3500;
  const CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000;
  const CACHE_MAX_ENTRIES = 50;
  const CEP_CACHE_STORAGE_KEY =
    (catalog && catalog.STORE_CONFIG && catalog.STORE_CONFIG.cepCacheStorageKey) ||
    'banana_guedes_cep_cache_v1';

  function sanitizeCep(value) {
    return String(value || '').replace(/\D+/g, '').slice(0, 8);
  }

  function formatCep(value) {
    const digits = sanitizeCep(value);
    if (digits.length <= 5) {
      return digits;
    }
    return digits.slice(0, 5) + '-' + digits.slice(5);
  }

  function isValidCepFormat(value) {
    return sanitizeCep(value).length === 8;
  }

  function normalizeText(value, maxLength) {
    const text = String(value || '').trim().replace(/\s+/g, ' ');
    if (typeof maxLength === 'number' && maxLength > 0) {
      return text.slice(0, maxLength);
    }
    return text;
  }

  function normalizeUf(value) {
    return String(value || '')
      .replace(/[^a-zA-Z]/g, '')
      .toUpperCase()
      .slice(0, 2);
  }

  function isCepValidated(location) {
    return Boolean(
      location &&
        location.validated === true &&
        isValidCepFormat(location.cep)
    );
  }

  function isLocationReady(location) {
    return Boolean(
      isCepValidated(location) &&
        normalizeText(location.numero, 20).length > 0
    );
  }

  function normalizeLocationRecord(raw) {
    if (!raw || !isValidCepFormat(raw.cep) || raw.validated !== true) {
      return null;
    }

    return {
      cep: formatCep(raw.cep),
      logradouro: normalizeText(raw.logradouro, 140),
      numero: normalizeText(raw.numero, 20),
      complemento: normalizeText(raw.complemento, 80),
      bairro: normalizeText(raw.bairro, 100),
      localidade: normalizeText(raw.localidade, 100),
      uf: normalizeUf(raw.uf),
      validated: true,
    };
  }

  function createCepCache(options) {
    const opts = options || {};
    const memory = new Map();
    const storage =
      typeof opts.storage !== 'undefined'
        ? opts.storage
        : getDefaultStorage();
    const storageKey = opts.storageKey || CEP_CACHE_STORAGE_KEY;
    const ttlMs =
      typeof opts.ttlMs === 'number' && opts.ttlMs > 0 ? opts.ttlMs : CACHE_TTL_MS;
    const maxEntries =
      typeof opts.maxEntries === 'number' && opts.maxEntries > 0
        ? opts.maxEntries
        : CACHE_MAX_ENTRIES;

    let hydrated = false;

    function hydrate() {
      if (hydrated) {
        return;
      }
      hydrated = true;
      if (!storage || typeof storage.getItem !== 'function') {
        return;
      }
      try {
        const raw = storage.getItem(storageKey);
        if (!raw) {
          return;
        }
        const parsed = JSON.parse(raw);
        if (!parsed || typeof parsed !== 'object') {
          return;
        }
        const now = Date.now();
        Object.keys(parsed).forEach(function (digits) {
          const entry = parsed[digits];
          if (
            !entry ||
            typeof entry.expiresAt !== 'number' ||
            entry.expiresAt <= now
          ) {
            return;
          }
          const normalized = normalizeLocationRecord(entry.location);
          if (normalized) {
            memory.set(digits, {
              location: normalized,
              expiresAt: entry.expiresAt,
            });
          }
        });
      } catch (_err) {
        // Ignora cache corrompido
      }
    }

    function persist() {
      if (!storage || typeof storage.setItem !== 'function') {
        return;
      }
      try {
        const obj = {};
        memory.forEach(function (value, key) {
          obj[key] = value;
        });
        storage.setItem(storageKey, JSON.stringify(obj));
      } catch (_err) {
        // Ignora erro de cota/privacidade
      }
    }

    function get(digits) {
      hydrate();
      const entry = memory.get(digits);
      if (!entry) {
        return null;
      }
      if (entry.expiresAt <= Date.now()) {
        memory.delete(digits);
        persist();
        return null;
      }
      return Object.assign({}, entry.location);
    }

    function set(digits, location) {
      hydrate();
      const normalized = normalizeLocationRecord(location);
      if (!normalized) {
        return;
      }
      if (memory.has(digits)) {
        memory.delete(digits);
      } else if (memory.size >= maxEntries) {
        const oldestKey = memory.keys().next().value;
        if (oldestKey) {
          memory.delete(oldestKey);
        }
      }
      memory.set(digits, {
        location: normalized,
        expiresAt: Date.now() + ttlMs,
      });
      persist();
    }

    function clear() {
      hydrated = true;
      memory.clear();
      if (storage && typeof storage.removeItem === 'function') {
        try {
          storage.removeItem(storageKey);
        } catch (_err) {
          // Ignora
        }
      }
    }

    return {
      get: get,
      set: set,
      clear: clear,
    };
  }

  function getDefaultStorage() {
    try {
      return typeof globalThis !== 'undefined' && globalThis.localStorage
        ? globalThis.localStorage
        : null;
    } catch (_err) {
      return null;
    }
  }

  const defaultCache = createCepCache();
  const inflightRequests = new Map();

  function parseViaCepPayload(data, digits) {
    if (!data || data.erro === true || data.erro === 'true') {
      return { status: 'not_found' };
    }
    const location = normalizeLocationRecord({
      cep: data.cep || digits,
      logradouro: data.logradouro,
      numero: '',
      complemento: '',
      bairro: data.bairro,
      localidade: data.localidade,
      uf: data.uf,
      validated: true,
    });
    if (!location) {
      return { status: 'not_found' };
    }
    return { status: 'ok', location: location, source: 'viacep' };
  }

  function parseBrasilApiPayload(data, digits, sourceName) {
    if (!data || typeof data !== 'object') {
      return { status: 'error' };
    }
    const location = normalizeLocationRecord({
      cep: data.cep || digits,
      logradouro: data.street,
      numero: '',
      complemento: '',
      bairro: data.neighborhood,
      localidade: data.city,
      uf: data.state,
      validated: true,
    });
    if (!location) {
      return { status: 'error' };
    }
    return { status: 'ok', location: location, source: sourceName };
  }

  async function fetchProvider(url, parser, fetchFn, timeoutMs, externalSignal) {
    const hasAbortController = typeof globalThis.AbortController === 'function';
    const controller = hasAbortController ? new globalThis.AbortController() : null;
    let timerId = null;

    if (controller) {
      timerId = setTimeout(function () {
        controller.abort();
      }, timeoutMs);

      if (externalSignal) {
        if (externalSignal.aborted) {
          controller.abort();
        } else {
          externalSignal.addEventListener(
            'abort',
            function () {
              controller.abort();
            },
            { once: true }
          );
        }
      }
    }

    try {
      const fetchOptions = controller ? { signal: controller.signal } : {};
      const response = await fetchFn(url, fetchOptions);
      if (!response) {
        return { status: 'error' };
      }
      if (response.status === 404) {
        return { status: 'not_found' };
      }
      if (!response.ok) {
        return { status: 'error' };
      }
      const data = await response.json();
      return parser(data);
    } catch (_err) {
      return { status: 'error' };
    } finally {
      if (timerId !== null) {
        clearTimeout(timerId);
      }
    }
  }

  function raceProviders(providers) {
    return new Promise(function (resolve) {
      let remaining = providers.length;
      let settled = false;
      const results = [];

      providers.forEach(function (providerFactory, idx) {
        Promise.resolve()
          .then(providerFactory)
          .then(function (res) {
            if (settled) {
              return;
            }
            if (res && res.status === 'ok') {
              settled = true;
              resolve(res);
              return;
            }
            results[idx] = res || { status: 'error' };
            remaining -= 1;
            if (remaining === 0) {
              const viaCepResult = results[0];
              const allNotFound = results.every(function (r) {
                return r && r.status === 'not_found';
              });
              if (
                allNotFound ||
                (viaCepResult && viaCepResult.status === 'not_found')
              ) {
                resolve({ status: 'not_found' });
              } else {
                resolve({ status: 'error' });
              }
            }
          });
      });
    });
  }

  /**
   * Consulta o CEP com cache local + corrida paralela ViaCEP e BrasilAPI v2
   * (+ fallback BrasilAPI v1), garantindo resposta rápida mesmo com alta demanda.
   */
  async function lookupCep(rawCep, options) {
    const opts = options || {};
    const digits = sanitizeCep(rawCep);

    if (digits.length !== 8) {
      return {
        ok: false,
        errorCode: 'invalid_format',
        message:
          'Por favor, informe um CEP válido com 8 números (exemplo: 01001-000).',
      };
    }

    const cache =
      opts.cache === null
        ? null
        : opts.cache || defaultCache;

    if (cache) {
      const cached = cache.get(digits);
      if (cached) {
        return {
          ok: true,
          location: cached,
          source: 'cache',
        };
      }
    }

    const fetchFn =
      typeof opts.fetchImpl === 'function'
        ? opts.fetchImpl
        : typeof globalThis.fetch === 'function'
          ? globalThis.fetch.bind(globalThis)
          : null;

    if (!fetchFn) {
      return {
        ok: false,
        errorCode: 'network_error',
        message:
          'Não foi possível consultar o CEP neste navegador. Você pode preencher seu endereço manualmente abaixo.',
      };
    }

    const useInflightDedup = !opts.fetchImpl && !opts.cache;
    if (useInflightDedup && inflightRequests.has(digits)) {
      return inflightRequests.get(digits);
    }

    const timeoutMs =
      typeof opts.timeoutMs === 'number' && opts.timeoutMs > 0
        ? opts.timeoutMs
        : PROVIDER_TIMEOUT_MS;

    const runLookup = async function () {
      const hasAbortController = typeof globalThis.AbortController === 'function';
      const raceController = hasAbortController
        ? new globalThis.AbortController()
        : null;
      const raceSignal = raceController ? raceController.signal : null;

      const primary = await raceProviders([
        function () {
          return fetchProvider(
            'https://viacep.com.br/ws/' + digits + '/json/',
            function (data) {
              return parseViaCepPayload(data, digits);
            },
            fetchFn,
            timeoutMs,
            raceSignal
          );
        },
        function () {
          return fetchProvider(
            'https://brasilapi.com.br/api/cep/v2/' + digits,
            function (data) {
              return parseBrasilApiPayload(data, digits, 'brasilapi-v2');
            },
            fetchFn,
            timeoutMs,
            raceSignal
          );
        },
      ]);

      if (raceController) {
        raceController.abort();
      }

      if (primary.status === 'ok') {
        if (cache) {
          cache.set(digits, primary.location);
        }
        return {
          ok: true,
          location: Object.assign({}, primary.location),
          source: primary.source,
        };
      }

      if (primary.status === 'not_found') {
        return {
          ok: false,
          errorCode: 'not_found',
          message:
            'Não encontramos esse CEP. Por favor, confira os números digitados e tente novamente.',
        };
      }

      // Fallback rápido se ViaCEP e BrasilAPI v2 falharam por rede/timeout
      const fallback = await fetchProvider(
        'https://brasilapi.com.br/api/cep/v1/' + digits,
        function (data) {
          return parseBrasilApiPayload(data, digits, 'brasilapi-v1');
        },
        fetchFn,
        timeoutMs,
        null
      );

      if (fallback.status === 'ok') {
        if (cache) {
          cache.set(digits, fallback.location);
        }
        return {
          ok: true,
          location: Object.assign({}, fallback.location),
          source: fallback.source,
        };
      }

      if (fallback.status === 'not_found') {
        return {
          ok: false,
          errorCode: 'not_found',
          message:
            'Não encontramos esse CEP. Por favor, confira os números digitados e tente novamente.',
        };
      }

      return {
        ok: false,
        errorCode: 'network_error',
        message:
          'Os serviços de busca de CEP estão instáveis no momento. Você pode tentar novamente ou preencher o endereço manualmente.',
      };
    };

    const promise = runLookup();
    if (useInflightDedup) {
      inflightRequests.set(digits, promise);
      promise.finally(function () {
        inflightRequests.delete(digits);
      });
    }

    return promise;
  }

  function clearLookupCache() {
    defaultCache.clear();
    inflightRequests.clear();
  }

  function createLocationStore(options) {
    const opts = options || {};
    const storage = typeof opts.storage !== 'undefined' ? opts.storage : null;
    const storageKey =
      opts.storageKey ||
      (catalog ? catalog.STORE_CONFIG.locationStorageKey : 'location_v1');

    let location = null;
    const listeners = new Set();

    function cloneLocation(loc) {
      return loc ? Object.assign({}, loc) : null;
    }

    function notify() {
      const snapshot = cloneLocation(location);
      listeners.forEach(function (listener) {
        listener(snapshot);
      });
      return snapshot;
    }

    function persist() {
      if (!storage) {
        return;
      }
      try {
        if (!location) {
          if (typeof storage.removeItem === 'function') {
            storage.removeItem(storageKey);
          }
          return;
        }
        if (typeof storage.setItem === 'function') {
          storage.setItem(storageKey, JSON.stringify(location));
        }
      } catch (_err) {
        // Ignora bloqueios de armazenamento privado
      }
    }

    function load() {
      if (!storage || typeof storage.getItem !== 'function') {
        location = null;
        return null;
      }

      try {
        const raw = storage.getItem(storageKey);
        if (!raw) {
          location = null;
          return null;
        }
        const parsed = JSON.parse(raw);
        location = normalizeLocationRecord(parsed);
      } catch (_err) {
        location = null;
      }

      return cloneLocation(location);
    }

    function setLocation(nextLocation) {
      const normalized = normalizeLocationRecord(nextLocation);
      if (!normalized) {
        location = null;
        persist();
        return notify();
      }

      // Se o cliente buscou novamente o mesmo CEP, preserva número/complemento caso já preenchidos
      if (
        location &&
        location.cep === normalized.cep &&
        !normalized.numero &&
        location.numero
      ) {
        normalized.numero = location.numero;
      }
      if (
        location &&
        location.cep === normalized.cep &&
        !normalized.complemento &&
        location.complemento
      ) {
        normalized.complemento = location.complemento;
      }

      location = normalized;
      persist();
      return notify();
    }

    function updateDetails(details) {
      if (!location || !isCepValidated(location)) {
        return null;
      }
      const input = details || {};
      location = normalizeLocationRecord({
        cep: location.cep,
        logradouro:
          typeof input.logradouro === 'string'
            ? input.logradouro
            : location.logradouro,
        numero:
          typeof input.numero === 'string' ? input.numero : location.numero,
        complemento:
          typeof input.complemento === 'string'
            ? input.complemento
            : location.complemento,
        bairro:
          typeof input.bairro === 'string' ? input.bairro : location.bairro,
        localidade:
          typeof input.localidade === 'string'
            ? input.localidade
            : location.localidade,
        uf: typeof input.uf === 'string' ? input.uf : location.uf,
        validated: true,
      });
      persist();
      return notify();
    }

    function setManualLocation(input) {
      const data = input || {};
      const digits = sanitizeCep(data.cep);
      const numero = normalizeText(data.numero, 20);
      const localidade = normalizeText(data.localidade, 100);
      const uf = normalizeUf(data.uf);

      if (digits.length !== 8) {
        return {
          ok: false,
          message: 'Informe um CEP válido com 8 números para continuar.',
        };
      }
      if (!numero) {
        return {
          ok: false,
          message: 'Por favor, informe o número da casa (ou S/N) para continuar.',
        };
      }
      if (!localidade || uf.length !== 2) {
        return {
          ok: false,
          message: 'Informe sua cidade e estado (UF com 2 letras) para continuar.',
        };
      }

      const saved = setLocation({
        cep: digits,
        logradouro: data.logradouro,
        numero: numero,
        complemento: data.complemento,
        bairro: data.bairro,
        localidade: localidade,
        uf: uf,
        validated: true,
      });

      return {
        ok: true,
        location: saved,
      };
    }

    function clear() {
      if (!location) {
        return null;
      }
      location = null;
      persist();
      return notify();
    }

    function getLocation() {
      return cloneLocation(location);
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
      getLocation: getLocation,
      setLocation: setLocation,
      updateDetails: updateDetails,
      setManualLocation: setManualLocation,
      clear: clear,
      load: load,
      subscribe: subscribe,
    };
  }

  return {
    PROVIDER_TIMEOUT_MS: PROVIDER_TIMEOUT_MS,
    sanitizeCep: sanitizeCep,
    formatCep: formatCep,
    isValidCepFormat: isValidCepFormat,
    isCepValidated: isCepValidated,
    isLocationReady: isLocationReady,
    lookupCep: lookupCep,
    clearLookupCache: clearLookupCache,
    createCepCache: createCepCache,
    createLocationStore: createLocationStore,
  };
});

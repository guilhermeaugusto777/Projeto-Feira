'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const catalog = require('../js/catalog.js');
const cepApi = require('../js/cep.js');
const cartApi = require('../js/cart.js');

function createMemoryStorage() {
  const data = new Map();
  return {
    getItem(key) {
      return data.has(key) ? data.get(key) : null;
    },
    setItem(key, value) {
      data.set(key, String(value));
    },
    removeItem(key) {
      data.delete(key);
    },
    dump() {
      return Object.fromEntries(data.entries());
    },
  };
}

test('Configuração oficial e catálogo completo com 5 variedades da Banana Guedes', () => {
  assert.equal(catalog.STORE_CONFIG.brandName, 'Banana Guedes');
  assert.equal(catalog.STORE_CONFIG.whatsappPhone, '5511989171953');
  assert.equal(catalog.VARIETIES.length, 5);

  ['nanica', 'prata'].forEach((varietyId) => {
    const variety = catalog.getVarietyById(varietyId);
    assert.ok(variety);
    assert.equal(variety.hasSizeOptions, true);
    assert.equal(catalog.getSizeById(varietyId, 'miuda').priceCents, 1200);
    assert.equal(catalog.getSizeById(varietyId, 'media').priceCents, 1500);
    assert.equal(catalog.getSizeById(varietyId, 'grauda').priceCents, 2000);
  });

  const maca = catalog.getVarietyById('maca');
  assert.ok(maca);
  assert.equal(maca.name, 'Banana Maçã');
  assert.equal(maca.hasSizeOptions, false);
  assert.equal(maca.fixedQuantityOnCard, true);
  assert.equal(maca.unitLabel, 'a dúzia');
  assert.equal(catalog.getSizeById('maca', 'unico').priceCents, 2000);

  const terra = catalog.getVarietyById('terra');
  assert.ok(terra);
  assert.equal(terra.name, 'Banana da Terra');
  assert.equal(terra.hasSizeOptions, false);
  assert.equal(terra.fixedQuantityOnCard, true);
  assert.equal(terra.unitLabel, 'por 3 unidades');
  assert.equal(terra.packType, 'three_units');
  assert.equal(catalog.getSizeById('terra', 'unico').priceCents, 1000);

  const ouro = catalog.getVarietyById('ouro');
  assert.ok(ouro);
  assert.equal(ouro.name, 'Banana Ouro');
  assert.equal(ouro.hasSizeOptions, false);
  assert.equal(ouro.fixedQuantityOnCard, true);
  assert.equal(ouro.unitLabel, 'a dúzia');
  assert.equal(catalog.getSizeById('ouro', 'unico').priceCents, 1500);

  assert.deepEqual(
    catalog.RIPENESS_OPTIONS.map((r) => r.id),
    ['firme', 'esverdeada', 'verde']
  );
});

test('Carrinho separa combinações distintas e calcula corretamente dúzias e porções de 3 unidades', () => {
  const storage = createMemoryStorage();
  const store = cartApi.createCartStore({ catalog, storage });

  // 2 dúzias de Banana Nanica Média Firme = R$ 30,00
  store.addItem({
    varietyId: 'nanica',
    sizeId: 'media',
    ripenessId: 'firme',
    qty: 2,
  });

  // 1 dúzia de Banana Maçã Firme = R$ 20,00
  store.addItem({
    varietyId: 'maca',
    sizeId: 'unico',
    ripenessId: 'firme',
    qty: 1,
  });

  // 1 porção (3 unidades) de Banana da Terra Esverdeada = R$ 10,00
  store.addItem({
    varietyId: 'terra',
    sizeId: 'unico',
    ripenessId: 'esverdeada',
    qty: 1,
  });

  // 1 dúzia de Banana Ouro Verde = R$ 15,00
  store.addItem({
    varietyId: 'ouro',
    sizeId: 'unico',
    ripenessId: 'verde',
    qty: 1,
  });

  let snapshot = store.getSnapshot();
  assert.equal(snapshot.totalItemsCount, 4);
  assert.equal(snapshot.totalDozens, 5);
  assert.equal(snapshot.totalCents, 7500);

  const terraItem = snapshot.items.find((i) => i.varietyId === 'terra');
  assert.equal(terraItem.formattedQty, '3 unidades');
  assert.equal(terraItem.subtotalCents, 1000);

  // Incrementar Banana da Terra para 2 porções = 6 unidades = R$ 20,00
  store.incrementItem(terraItem.key);
  snapshot = store.getSnapshot();
  const terraUpdated = snapshot.items.find((i) => i.varietyId === 'terra');
  assert.equal(terraUpdated.formattedQty, '2 porções (6 unidades)');
  assert.equal(terraUpdated.subtotalCents, 2000);
  assert.equal(snapshot.totalCents, 8500);
});

test('Incrementar, decrementar, remover e limpar o carrinho funcionam com precisão', () => {
  const storage = createMemoryStorage();
  const store = cartApi.createCartStore({ catalog, storage });

  store.addItem({
    varietyId: 'prata',
    sizeId: 'miuda',
    ripenessId: 'verde',
    qty: 1,
  });

  const key = 'prata::miuda::verde';
  store.incrementItem(key);
  assert.equal(store.getSnapshot().items[0].qty, 2);
  assert.equal(store.getSnapshot().totalCents, 2400);

  store.decrementItem(key);
  assert.equal(store.getSnapshot().items[0].qty, 1);
  assert.equal(store.getSnapshot().totalCents, 1200);

  store.decrementItem(key);
  assert.equal(store.getSnapshot().items.length, 0);
  assert.equal(store.getSnapshot().totalCents, 0);

  store.addItem({ varietyId: 'nanica', sizeId: 'grauda', ripenessId: 'firme', qty: 2 });
  store.clear();
  assert.equal(store.getSnapshot().items.length, 0);
});

test('Carrinho ignora dados inválidos ou corrompidos no localStorage', () => {
  const storage = createMemoryStorage();
  storage.setItem(catalog.STORE_CONFIG.cartStorageKey, '{json invalido');

  const storeCorrupted = cartApi.createCartStore({ catalog, storage });
  assert.equal(storeCorrupted.getSnapshot().items.length, 0);

  storage.setItem(
    catalog.STORE_CONFIG.cartStorageKey,
    JSON.stringify([
      { varietyId: 'nanica', sizeId: 'media', ripenessId: 'firme', qty: 2, priceCents: 1 },
      { varietyId: 'inexistente', sizeId: 'media', ripenessId: 'firme', qty: 5 },
      { varietyId: 'prata', sizeId: 'grauda', ripenessId: 'verde', qty: -3 },
    ])
  );

  const storeFiltered = cartApi.createCartStore({ catalog, storage });
  const snapshot = storeFiltered.getSnapshot();
  assert.equal(snapshot.items.length, 1);
  assert.equal(snapshot.totalCents, 3000);
});

test('Corrida multi-provedor de CEP e cache local funcionam com velocidade e resiliência', async () => {
  cepApi.clearLookupCache();
  assert.equal(cepApi.formatCep('01001000'), '01001-000');
  assert.equal(cepApi.isValidCepFormat('01001-000'), true);
  assert.equal(cepApi.isValidCepFormat('1234'), false);

  const invalidResult = await cepApi.lookupCep('123');
  assert.equal(invalidResult.ok, false);
  assert.equal(invalidResult.errorCode, 'invalid_format');

  const cache1 = cepApi.createCepCache({ storage: createMemoryStorage() });
  let fetchCalls = 0;
  const viaCepWins = await cepApi.lookupCep('01001000', {
    cache: cache1,
    fetchImpl: async (url) => {
      fetchCalls += 1;
      if (url.includes('brasilapi.com.br')) {
        return { ok: false, status: 404, json: async () => ({}) };
      }
      return {
        ok: true,
        status: 200,
        json: async () => ({
          cep: '01001-000',
          logradouro: 'Praça da Sé',
          bairro: 'Sé',
          localidade: 'São Paulo',
          uf: 'sp',
        }),
      };
    },
  });
  assert.equal(viaCepWins.ok, true);
  assert.equal(viaCepWins.source, 'viacep');

  const beforeCachedCalls = fetchCalls;
  const cachedResult = await cepApi.lookupCep('01001-000', {
    cache: cache1,
    fetchImpl: async () => {
      fetchCalls += 1;
      throw new Error('Não deveria chamar rede quando está em cache');
    },
  });
  assert.equal(cachedResult.ok, true);
  assert.equal(cachedResult.source, 'cache');
  assert.equal(fetchCalls, beforeCachedCalls);

  const cache2 = cepApi.createCepCache({ storage: createMemoryStorage() });
  const brasilApiWins = await cepApi.lookupCep('01310-100', {
    cache: cache2,
    fetchImpl: async (url) => {
      if (url.includes('viacep.com.br')) {
        throw new Error('ViaCEP timeout');
      }
      return {
        ok: true,
        status: 200,
        json: async () => ({
          cep: '01310100',
          street: 'Avenida Paulista',
          neighborhood: 'Bela Vista',
          city: 'São Paulo',
          state: 'SP',
        }),
      };
    },
  });
  assert.equal(brasilApiWins.ok, true);
  assert.equal(brasilApiWins.source, 'brasilapi-v2');
  assert.equal(brasilApiWins.location.logradouro, 'Avenida Paulista');

  const notFoundResult = await cepApi.lookupCep('99999-999', {
    cache: null,
    fetchImpl: async (url) => {
      if (url.includes('viacep.com.br')) {
        return { ok: true, status: 200, json: async () => ({ erro: true }) };
      }
      return { ok: false, status: 404, json: async () => ({}) };
    },
  });
  assert.equal(notFoundResult.ok, false);
  assert.equal(notFoundResult.errorCode, 'not_found');

  const networkErrorResult = await cepApi.lookupCep('01001-000', {
    cache: null,
    fetchImpl: async () => {
      throw new Error('Network down');
    },
  });
  assert.equal(networkErrorResult.ok, false);
  assert.equal(networkErrorResult.errorCode, 'network_error');
});

test('Número da casa é obrigatório e preservado na LocationStore e fallback manual', () => {
  const storage = createMemoryStorage();
  const locationStore = cepApi.createLocationStore({
    storage,
    storageKey: catalog.STORE_CONFIG.locationStorageKey,
  });

  assert.equal(cepApi.isCepValidated(locationStore.getLocation()), false);
  assert.equal(cepApi.isLocationReady(locationStore.getLocation()), false);

  locationStore.setLocation({
    cep: '01001-000',
    logradouro: 'Praça da Sé',
    numero: '',
    complemento: '',
    bairro: 'Sé',
    localidade: 'São Paulo',
    uf: 'SP',
    validated: true,
  });

  assert.equal(cepApi.isCepValidated(locationStore.getLocation()), true);
  assert.equal(cepApi.isLocationReady(locationStore.getLocation()), false);

  const updated = locationStore.updateDetails({
    numero: '125',
    complemento: 'Apto 42',
  });

  assert.equal(cepApi.isLocationReady(updated), true);
  assert.equal(updated.numero, '125');
  assert.equal(updated.complemento, 'Apto 42');

  const reloadedStore = cepApi.createLocationStore({
    storage,
    storageKey: catalog.STORE_CONFIG.locationStorageKey,
  });
  assert.deepEqual(reloadedStore.getLocation(), updated);

  const manualFail = locationStore.setManualLocation({
    cep: '01001-000',
    numero: '',
    localidade: 'São Paulo',
    uf: 'SP',
  });
  assert.equal(manualFail.ok, false);

  const manualOk = locationStore.setManualLocation({
    cep: '01001-000',
    logradouro: 'Rua da Feira',
    numero: '88',
    complemento: 'Casa 2',
    bairro: 'Centro',
    localidade: 'São Paulo',
    uf: 'sp',
  });
  assert.equal(manualOk.ok, true);
  assert.equal(manualOk.location.numero, '88');
  assert.equal(manualOk.location.uf, 'SP');
  assert.equal(cepApi.isLocationReady(manualOk.location), true);
});

test('WhatsApp exige CEP + número da casa e monta mensagem com Nanica, Maçã, da Terra e Ouro para +55 11 98917-1953', () => {
  const storage = createMemoryStorage();
  const store = cartApi.createCartStore({ catalog, storage });

  store.addItem({
    varietyId: 'nanica',
    sizeId: 'media',
    ripenessId: 'firme',
    qty: 2,
  });
  store.addItem({
    varietyId: 'maca',
    sizeId: 'unico',
    ripenessId: 'firme',
    qty: 1,
  });
  store.addItem({
    varietyId: 'terra',
    sizeId: 'unico',
    ripenessId: 'esverdeada',
    qty: 1,
  });
  store.addItem({
    varietyId: 'ouro',
    sizeId: 'unico',
    ripenessId: 'verde',
    qty: 1,
  });

  const snapshot = store.getSnapshot();
  // 30 + 20 + 10 + 15 = R$ 75,00 (7500)
  assert.equal(snapshot.totalCents, 7500);

  assert.equal(cartApi.buildWhatsAppOrderUrl(snapshot, null, catalog.STORE_CONFIG), null);
  assert.equal(
    cartApi.buildWhatsAppOrderUrl(
      snapshot,
      {
        cep: '01001-000',
        logradouro: 'Praça da Sé',
        numero: '',
        bairro: 'Sé',
        localidade: 'São Paulo',
        uf: 'SP',
        validated: true,
      },
      catalog.STORE_CONFIG
    ),
    null
  );

  const validLocation = {
    cep: '01001-000',
    logradouro: 'Praça da Sé',
    numero: '120',
    complemento: 'Bloco B, Apto 14',
    bairro: 'Sé',
    localidade: 'São Paulo',
    uf: 'SP',
    validated: true,
  };

  const url = cartApi.buildWhatsAppOrderUrl(
    snapshot,
    validLocation,
    catalog.STORE_CONFIG
  );
  assert.ok(url);
  assert.ok(url.startsWith('https://wa.me/5511989171953?text='));

  const decoded = decodeURIComponent(url.split('?text=')[1]);
  assert.match(decoded, /Banana Guedes/);
  assert.match(decoded, /1\. Banana Nanica/);
  assert.match(decoded, /Tamanho: Média/);
  assert.match(decoded, /2\. Banana Maçã/);
  assert.match(decoded, /Valor por dúzia: R\$ 20,00/);
  assert.match(decoded, /3\. Banana da Terra/);
  assert.match(decoded, /Quantidade: 3 unidades/);
  assert.match(decoded, /Valor \(3 unidades\): R\$ 10,00/);
  assert.match(decoded, /4\. Banana Ouro/);
  assert.match(decoded, /Valor por dúzia: R\$ 15,00/);
  assert.match(decoded, /\*Total dos produtos: R\$ 75,00\*/);
  assert.match(decoded, /- CEP: 01001-000/);
  assert.match(decoded, /- Rua: Praça da Sé/);
  assert.match(decoded, /- Número: 120/);
  assert.match(decoded, /- Complemento: Bloco B, Apto 14/);
});

test('Suporta 70 clientes simultâneos com isolamento de carrinho/localização e resposta rápida', async () => {
  const sharedCache = cepApi.createCepCache({ storage: createMemoryStorage() });
  const t0 = Date.now();

  const mockFetch = async () => ({
    ok: true,
    status: 200,
    json: async () => ({
      cep: '01310-100',
      logradouro: 'Avenida Paulista',
      bairro: 'Bela Vista',
      localidade: 'São Paulo',
      uf: 'SP',
    }),
  });

  const sessions = Array.from({ length: 70 }, (_, idx) => async () => {
    const userStorage = createMemoryStorage();
    const cart = cartApi.createCartStore({ catalog, storage: userStorage });
    const locStore = cepApi.createLocationStore({ storage: userStorage });

    const dozens = (idx % 3) + 1;
    cart.addItem({
      varietyId: idx % 2 === 0 ? 'nanica' : 'prata',
      sizeId: 'media',
      ripenessId: 'firme',
      qty: dozens,
    });
    cart.addItem({
      varietyId: 'terra',
      sizeId: 'unico',
      ripenessId: 'firme',
      qty: 1,
    });

    const lookup = await cepApi.lookupCep('01310-100', {
      cache: sharedCache,
      fetchImpl: mockFetch,
    });
    assert.equal(lookup.ok, true);

    locStore.setLocation(lookup.location);
    const updatedLoc = locStore.updateDetails({ numero: String(100 + idx) });
    const snapshot = cart.getSnapshot();
    const url = cartApi.buildWhatsAppOrderUrl(
      snapshot,
      updatedLoc,
      catalog.STORE_CONFIG
    );

    assert.equal(snapshot.totalCents, dozens * 1500 + 1000);
    assert.ok(url && url.startsWith('https://wa.me/5511989171953?text='));
    const decoded = decodeURIComponent(url.split('?text=')[1]);
    assert.match(decoded, new RegExp(`- Número: ${100 + idx}\\b`));
  });

  await Promise.all(sessions.map((fn) => fn()));
  const elapsedMs = Date.now() - t0;
  assert.ok(elapsedMs < 1000, `Esperado < 1000ms para 70 sessões, levou ${elapsedMs}ms`);
});

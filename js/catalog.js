(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.BananaGuedesCatalog = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  /**
   * Configuração central da loja Banana Guedes.
   * Atualize o telefone oficial (somente dígitos, com DDI e DDD) ou chaves aqui.
   */
  const STORE_CONFIG = Object.freeze({
    brandName: 'Banana Guedes',
    whatsappPhone: '5511989171953',
    whatsappDisplay: '+55 11 98917-1953',
    currency: 'BRL',
    locale: 'pt-BR',
    cartStorageKey: 'banana_guedes_cart_v1',
    locationStorageKey: 'banana_guedes_location_v1',
    cepCacheStorageKey: 'banana_guedes_cep_cache_v1',
  });

  /**
   * Tamanhos padrão (preços em centavos por dúzia para manter precisão exata).
   * Para alterar um preço no futuro, edite priceCents (ex.: 1500 = R$ 15,00).
   */
  const SIZES = Object.freeze([
    Object.freeze({ id: 'miuda', label: 'Miúda', priceCents: 1200 }),
    Object.freeze({ id: 'media', label: 'Média', priceCents: 1500 }),
    Object.freeze({ id: 'grauda', label: 'Graúda', priceCents: 2000 }),
  ]);

  function cloneSizesForVariety(overrides) {
    const custom = overrides || {};
    return Object.freeze(
      SIZES.map(function (size) {
        const priceCents =
          typeof custom[size.id] === 'number' ? custom[size.id] : size.priceCents;
        return Object.freeze({
          id: size.id,
          label: size.label,
          priceCents: priceCents,
        });
      })
    );
  }

  /**
   * Opções de ponto de maturação e coloração disponíveis para cada variedade.
   */
  const RIPENESS_OPTIONS = Object.freeze([
    Object.freeze({
      id: 'firme',
      label: 'Firme',
      shortDesc: 'Madura, mas ainda firme',
      description:
        'Banana madura, mas ainda firme. Ideal para quem deseja que as bananas durem durante a semana.',
      colorToken: 'firme',
    }),
    Object.freeze({
      id: 'esverdeada',
      label: 'Esverdeada',
      shortDesc: 'Começando a amarelar',
      description:
        'Banana ainda verde, começando a amarelar. Ideal para quem prefere consumir as bananas gradualmente.',
      colorToken: 'esverdeada',
    }),
    Object.freeze({
      id: 'verde',
      label: 'Verde',
      shortDesc: 'Para consumir em ~4 dias',
      description:
        'Banana verde. Indicada para quem pretende começar a consumir após aproximadamente quatro dias.',
      colorToken: 'verde',
    }),
  ]);

  /**
   * Variedades oficiais da feira Banana Guedes.
   * Nanica e Prata possuem seleção de tamanho e quantidade no card;
   * Maçã, da Terra e Ouro possuem preço e unidade de venda fixos.
   */
  const VARIETIES = Object.freeze([
    Object.freeze({
      id: 'nanica',
      name: 'Banana Nanica',
      varietyLabel: 'Nanica',
      tagline: 'Doce, macia e muito saborosa para o dia a dia, vitaminas e receitas.',
      image: 'assets/images/banana-nanica.jpg',
      imageAlt: 'Cacho fresco de Banana Nanica selecionada na feira Banana Guedes',
      hasSizeOptions: true,
      fixedQuantityOnCard: false,
      unitLabel: 'por dúzia',
      saleSummary: '',
      whatsappUnitPriceLabel: 'Valor por dúzia',
      packType: 'dozen',
      defaultSizeId: 'media',
      defaultRipenessId: 'firme',
      sizes: cloneSizesForVariety(),
    }),
    Object.freeze({
      id: 'prata',
      name: 'Banana Prata',
      varietyLabel: 'Prata',
      tagline: 'Firme, equilibrada e versátil para lanches, marmitas e sobremesas.',
      image: 'assets/images/banana-prata.jpg',
      imageAlt: 'Cacho fresco de Banana Prata selecionada na feira Banana Guedes',
      hasSizeOptions: true,
      fixedQuantityOnCard: false,
      unitLabel: 'por dúzia',
      saleSummary: '',
      whatsappUnitPriceLabel: 'Valor por dúzia',
      packType: 'dozen',
      defaultSizeId: 'media',
      defaultRipenessId: 'firme',
      sizes: cloneSizesForVariety(),
    }),
    Object.freeze({
      id: 'maca',
      name: 'Banana Maçã',
      varietyLabel: 'Maçã',
      tagline: 'Aromática, macia e levemente adocicada, ótima para consumo in natura.',
      image: 'assets/images/banana-maca.jpg',
      imageAlt: 'Cacho fresco de Banana Maçã selecionada na feira Banana Guedes',
      hasSizeOptions: false,
      fixedQuantityOnCard: true,
      unitLabel: 'a dúzia',
      saleSummary: 'Venda por dúzia (12 unidades) • Preço fixo',
      whatsappUnitPriceLabel: 'Valor por dúzia',
      packType: 'dozen',
      defaultSizeId: 'unico',
      defaultRipenessId: 'firme',
      sizes: Object.freeze([
        Object.freeze({ id: 'unico', label: 'Padrão', priceCents: 2000 }),
      ]),
    }),
    Object.freeze({
      id: 'terra',
      name: 'Banana da Terra',
      varietyLabel: 'da Terra',
      tagline: 'Encorpada e saborosa, perfeita para cozinhar, assar, grelhar ou fritar.',
      image: 'assets/images/banana-da-terra.jpg',
      imageAlt: 'Porção com 3 unidades de Banana da Terra selecionadas na feira Banana Guedes',
      hasSizeOptions: false,
      fixedQuantityOnCard: true,
      unitLabel: 'por 3 unidades',
      saleSummary: 'Porção fixa com 3 unidades • Preço fixo',
      whatsappUnitPriceLabel: 'Valor (3 unidades)',
      packType: 'three_units',
      defaultSizeId: 'unico',
      defaultRipenessId: 'firme',
      sizes: Object.freeze([
        Object.freeze({ id: 'unico', label: '3 unidades', priceCents: 1000 }),
      ]),
    }),
    Object.freeze({
      id: 'ouro',
      name: 'Banana Ouro',
      varietyLabel: 'Ouro',
      tagline: 'Pequena, bem docinha e muito perfumada, ideal para lanches rápidos.',
      image: 'assets/images/banana-ouro.jpg',
      imageAlt: 'Cacho fresco de Banana Ouro selecionada na feira Banana Guedes',
      hasSizeOptions: false,
      fixedQuantityOnCard: true,
      unitLabel: 'a dúzia',
      saleSummary: 'Venda por dúzia (12 unidades) • Preço fixo',
      whatsappUnitPriceLabel: 'Valor por dúzia',
      packType: 'dozen',
      defaultSizeId: 'unico',
      defaultRipenessId: 'firme',
      sizes: Object.freeze([
        Object.freeze({ id: 'unico', label: 'Padrão', priceCents: 1500 }),
      ]),
    }),
  ]);

  function getVarietyById(varietyId) {
    return (
      VARIETIES.find(function (variety) {
        return variety.id === varietyId;
      }) || null
    );
  }

  function getSizeById(varietyId, sizeId) {
    const variety = getVarietyById(varietyId);
    if (!variety) {
      return null;
    }
    return (
      variety.sizes.find(function (size) {
        return size.id === sizeId;
      }) || null
    );
  }

  function getRipenessById(ripenessId) {
    return (
      RIPENESS_OPTIONS.find(function (ripeness) {
        return ripeness.id === ripenessId;
      }) || null
    );
  }

  return {
    STORE_CONFIG: STORE_CONFIG,
    SIZES: SIZES,
    RIPENESS_OPTIONS: RIPENESS_OPTIONS,
    VARIETIES: VARIETIES,
    getVarietyById: getVarietyById,
    getSizeById: getSizeById,
    getRipenessById: getRipenessById,
  };
});

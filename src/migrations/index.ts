import * as migration_20260619_add_missing_locked_docs_columns from './20260619_add_missing_locked_docs_columns';
import * as migration_20260620_125822 from './20260620_125822';
import * as migration_20260620_links_profile from './20260620_links_profile';
import * as migration_20260620_drop_social_links from './20260620_drop_social_links';
import * as migration_20260620_drop_links_profile_correct from './20260620_drop_links_profile_correct';
import * as migration_20260620_fix_tenants_permissions from './20260620_fix_tenants_permissions';
import * as migration_20260620_profile_links from './20260620_profile_links';
import * as migration_20260620_content_network from './20260620_content_network';
import * as migration_20260908_remove_tenancy from './20260908_remove_tenancy';
import * as migration_20260908_work_grid_link_display from './20260908_work_grid_link_display';
import * as migration_20260909_add_site_global from './20260909_add_site_global';
import * as migration_20260913_digital_products from './20260913_digital_products';
import * as migration_20261013_fitness_products from './20261013_fitness_products';
import * as migration_20261027_business_card_logos_rows from './20261027_business_card_logos_rows';
import * as migration_20261027_business_card_payment_links from './20261027_business_card_payment_links';
import * as migration_20261027_shop_cards from './20261027_shop_cards';
import * as migration_20261028_shop_cards_accent from './20261028_shop_cards_accent';
import * as migration_20261021_business_card_fields from './20261021_business_card_fields';
import * as migration_20261113_remove_peptide_type from './20261113_remove_peptide_type';
import * as migration_20261113_lifewave from './20261113_lifewave';
import * as migration_20261113_printify_ids from './20261113_printify_ids';
import * as migration_20261113_merch_settings from './20261113_merch_settings';
import * as migration_20261212_beats_store from './20261212_beats_store';
import * as migration_20261216_fix_version_array_uuids from './20261216_fix_version_array_uuids';
import * as migration_20261113_orders_printify from './20261113_orders_printify';

export const migrations = [
  {
    up: migration_20260620_content_network.up,
    down: migration_20260620_content_network.down,
    name: '20260620_content_network'
  },
  {
    up: migration_20260908_remove_tenancy.up,
    down: migration_20260908_remove_tenancy.down,
    name: '20260908_remove_tenancy'
  },
  {
    up: migration_20260908_work_grid_link_display.up,
    down: migration_20260908_work_grid_link_display.down,
    name: '20260908_work_grid_link_display'
  },
  {
    up: migration_20260909_add_site_global.up,
    down: migration_20260909_add_site_global.down,
    name: '20260909_add_site_global'
  },
  {
    up: migration_20260913_digital_products.up,
    down: migration_20260913_digital_products.down,
    name: '20260913_digital_products'
  },
  {
    up: migration_20261013_fitness_products.up,
    down: migration_20261013_fitness_products.down,
    name: '20261013_fitness_products'
  },
  {
    up: migration_20261021_business_card_fields.up,
    down: migration_20261021_business_card_fields.down,
    name: '20261021_business_card_fields'
  },
  {
    up: migration_20261027_business_card_logos_rows.up,
    down: migration_20261027_business_card_logos_rows.down,
    name: '20261027_business_card_logos_rows'
  },
  {
    up: migration_20261027_business_card_payment_links.up,
    down: migration_20261027_business_card_payment_links.down,
    name: '20261027_business_card_payment_links'
  },
  {
    up: migration_20261027_shop_cards.up,
    down: migration_20261027_shop_cards.down,
    name: '20261027_shop_cards'
  },
  {
    up: migration_20261028_shop_cards_accent.up,
    down: migration_20261028_shop_cards_accent.down,
    name: '20261028_shop_cards_accent'
  },
  {
    up: migration_20261113_remove_peptide_type.up,
    down: migration_20261113_remove_peptide_type.down,
    name: '20261113_remove_peptide_type'
  },
  {
    up: migration_20261113_lifewave.up,
    down: migration_20261113_lifewave.down,
    name: '20261113_lifewave'
  },
  {
    up: migration_20261113_printify_ids.up,
    down: migration_20261113_printify_ids.down,
    name: '20261113_printify_ids'
  },
  {
    up: migration_20261113_merch_settings.up,
    down: migration_20261113_merch_settings.down,
    name: '20261113_merch_settings'
  },
  {
    up: migration_20261113_orders_printify.up,
    down: migration_20261113_orders_printify.down,
    name: '20261113_orders_printify'
  },
  {
    up: migration_20261212_beats_store.up,
    down: migration_20261212_beats_store.down,
    name: '20261212_beats_store'
  },
  {
    up: migration_20261216_fix_version_array_uuids.up,
    down: migration_20261216_fix_version_array_uuids.down,
    name: '20261216_fix_version_array_uuids'
  },
];

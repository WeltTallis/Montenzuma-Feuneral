const HOLD_TABLE = 'deceased_court_order_holds';
const EVENT_TABLE = 'deceased_court_order_hold_events';

const tables = [
  HOLD_TABLE,
  EVENT_TABLE,
];

exports.up = async function up(knex) {
  for (const tableName of tables) {
    if (!(await knex.schema.hasTable(tableName))) continue;
    if (!(await knex.schema.hasColumn(tableName, 'court_order_document_id'))) {
      await knex.schema.alterTable(tableName, (table) => {
        table.bigInteger('court_order_document_id').nullable();
      });
    }
    if (!(await knex.schema.hasColumn(tableName, 'court_order_document_name'))) {
      await knex.schema.alterTable(tableName, (table) => {
        table.string('court_order_document_name', 255).nullable();
      });
    }
  }
};

exports.down = async function down(knex) {
  for (const tableName of tables) {
    if (!(await knex.schema.hasTable(tableName))) continue;
    for (const column of ['court_order_document_name', 'court_order_document_id']) {
      if (await knex.schema.hasColumn(tableName, column)) {
        await knex.schema.alterTable(tableName, (table) => table.dropColumn(column));
      }
    }
  }
};

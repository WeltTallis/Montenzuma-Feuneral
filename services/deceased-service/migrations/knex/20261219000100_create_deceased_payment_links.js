exports.up = async function up(knex) {
  await knex.schema.createTable('deceased_payment_links', (table) => {
    table.bigIncrements('link_id');
    table.string('deceased_id', 100).notNullable();
    table.string('token_hash', 64).notNullable().unique('uq_deceased_payment_link_token');
    table.dateTime('expires_at').notNullable();
    table.dateTime('created_at').notNullable();
    table.dateTime('revoked_at').nullable();
    table.index(['deceased_id', 'revoked_at'], 'idx_deceased_payment_link_record');
  });
};

exports.down = async function down(knex) {
  await knex.schema.dropTableIfExists('deceased_payment_links');
};
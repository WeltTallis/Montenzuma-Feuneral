exports.up = async function (knex) {
  if (!(await knex.schema.hasColumn('hearse_bookings', 'deceased_id'))) {
    await knex.schema.alterTable('hearse_bookings', (table) => {
      table.string('deceased_id', 100).nullable();
      table.index(['deceased_id'], 'idx_hearse_booking_deceased');
    });
  }
};

exports.down = async function (knex) {
  if (await knex.schema.hasColumn('hearse_bookings', 'deceased_id')) {
    await knex.schema.alterTable('hearse_bookings', (table) => {
      table.dropIndex(['deceased_id'], 'idx_hearse_booking_deceased');
      table.dropColumn('deceased_id');
    });
  }
};

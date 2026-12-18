const TABLE = 'deceased_viewing_bookings';

exports.up = async function up(knex) {
  const tableExists = await knex.schema.hasTable(TABLE);
  if (!tableExists) {
    await knex.schema.createTable(TABLE, (table) => {
      table.bigIncrements('id');
      table.string('deceased_id', 100).notNullable();
      table.string('session_title', 200).notNullable();
      table.string('audience', 30).notNullable().defaultTo('public');
      table.date('booking_date').notNullable();
      table.time('start_time').notNullable();
      table.time('end_time').notNullable();
      table.string('location', 200).nullable();
      table.string('chapel_name', 200).nullable();
      table.string('officiant', 200).nullable();
      table.integer('expected_attendees').unsigned().nullable();
      table.integer('attendee_limit').unsigned().nullable();
      table.string('next_of_kin_name', 200).nullable();
      table.string('next_of_kin_relationship', 120).nullable();
      table.string('next_of_kin_phone', 40).nullable();
      table.string('next_of_kin_email', 254).nullable();
      table.boolean('extension_enabled').notNullable().defaultTo(false);
      table.string('status', 30).notNullable().defaultTo('scheduled');
      table.text('notes').nullable();
      table.dateTime('created_at').notNullable().defaultTo(knex.raw('CURRENT_TIMESTAMP'));
      table.dateTime('updated_at').notNullable().defaultTo(knex.raw('CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP'));
      table.index(['deceased_id', 'booking_date'], 'idx_viewing_deceased_date');
    });
    return;
  }

  const missingColumns = [
    ['next_of_kin_name', (table) => table.string('next_of_kin_name', 200).nullable()],
    ['next_of_kin_relationship', (table) => table.string('next_of_kin_relationship', 120).nullable()],
    ['next_of_kin_phone', (table) => table.string('next_of_kin_phone', 40).nullable()],
    ['next_of_kin_email', (table) => table.string('next_of_kin_email', 254).nullable()],
    ['extension_enabled', (table) => table.boolean('extension_enabled').notNullable().defaultTo(false)],
  ];

  for (const [column, addColumn] of missingColumns) {
    if (!(await knex.schema.hasColumn(TABLE, column))) {
      await knex.schema.alterTable(TABLE, addColumn);
    }
  }
};

exports.down = async function down(knex) {
  if (!(await knex.schema.hasTable(TABLE))) return;
  const [{ count }] = await knex(TABLE).count({ count: '*' });
  if (Number(count) > 0) {
    throw new Error(`Refusing to drop ${TABLE} while it contains booking records.`);
  }
  await knex.schema.dropTable(TABLE);
};

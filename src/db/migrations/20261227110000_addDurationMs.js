export const up = function (knex) {
  return knex.raw(`
    ALTER TABLE media ADD COLUMN duration_ms INTEGER;
  `);
};

export const down = function (knex) {
  return knex.raw(`
    ALTER TABLE media DROP COLUMN duration_ms;
  `);
};
